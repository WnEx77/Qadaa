"use client";

import { useEffect, useState } from "react";
import Celebrate, { confetti } from "@/components/Celebrate";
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

type Row = Results["players"][number];

/** لقب للبطل (ثابت لنفس الاسم) */
const TITLES = ["ملك القعدة 👑", "عقلية خارقة 🧠", "ما ينلعب معه 😤", "الأسطورة 🔥", "فلتة زمانه ✨", "شيخ اللعبة 🏅"];
const titleFor = (name: string) => TITLES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TITLES.length];

/**
 * منصة التتويج: تطلع بالتدريج (الثالث، الثاني، «طبول…»، الأول + كونفيتي)
 * podium = أول ثلاث مراكز (فاضي لو ما فيه)، rest = الباقين تحت
 */
function Podium({ podium, rest }: { podium: (Row | undefined)[]; rest: Row[] }) {
  // المراحل: ٠ بداية، ١ الثالث، ٢ الثاني، ٣ طبول، ٤ الأول
  const [stage, setStage] = useState(0);
  const has3 = !!podium[2];
  const has2 = !!podium[1];
  useEffect(() => {
    const steps = [has3 ? 900 : 0, has2 ? 900 : 0, 1300, 0].map((d, i, a) => a.slice(0, i + 1).reduce((x, y) => x + y, 400));
    const timers = steps.map((at, i) =>
      setTimeout(() => {
        setStage(i + 1);
        if (i < 2) sfx.pop();
        if (i === 2) sfx.drum();
        if (i === 3) {
          confetti(true);
          sfx.win();
        }
      }, at),
    );
    return () => timers.forEach(clearTimeout);
  }, [has3, has2]);

  const col = (p: Row | undefined, rank: 0 | 1 | 2, showAt: number) => {
    const h = ["h-[200px]", "h-[140px]", "h-[100px]"][rank];
    const bg = ["bg-saffron", "bg-mint", "bg-rose"][rank];
    const shown = !!p && stage >= showAt;
    return (
      <div className="flex w-[180px] flex-col items-center gap-2">
        <div className={`flex flex-col items-center transition-opacity duration-300 ${shown ? "pop-in opacity-100" : "opacity-0"}`}>
          <span className="text-6xl">{p?.emoji ?? "🙂"}</span>
          <span className="max-w-[170px] truncate font-display text-3xl">{p?.name ?? ""}</span>
          <span className="font-display text-2xl opacity-80">{p ? ar(p.score) : ""}</span>
        </div>
        <div className={`flex w-full items-start justify-center rounded-t-[22px] pt-3 ${h} ${bg} ${shown ? "rise" : "invisible"}`}>
          <span className="text-5xl">{MEDALS[rank]}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-w-[340px] flex-col items-center gap-5">
      <div className="flex min-h-[110px] items-end justify-center">
        {stage === 3 && <span className="drum inline-block font-display text-4xl">🥁 والبطل هو…</span>}
        {stage >= 4 && podium[0] && (
          <div className="pop-in text-center">
            <h1 className="font-display text-5xl">🏆 {podium[0].name}</h1>
            <p className="mt-1 text-2xl opacity-80">{titleFor(podium[0].name)}</p>
          </div>
        )}
      </div>
      <div className="flex items-end gap-3">
        {col(podium[1], 1, 2)}
        {col(podium[0], 0, 4)}
        {col(podium[2], 2, 1)}
      </div>
      {stage >= 4 && rest.length > 0 && (
        <div className="anim-in flex w-full max-w-[560px] flex-wrap justify-center gap-2">
          {rest.map((p, i) => (
            <span key={(p.id ?? p.name) + i} className="rounded-full bg-white px-4 py-2 text-xl">
              {ar(i + 1 + podium.filter(Boolean).length)}. {p.emoji} {p.name} – {ar(p.score)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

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
  // المنصة: لعبة فردية (مو المافيا) فيها بطل واحد واثنين أو أكثر جابوا نقاط
  const scorers = results.players.filter((p) => p.score > 0);
  const usePodium = !!results.solo && results.kind !== "mafia" && !!champ && scorers.length >= 2;
  const podium = usePodium ? [scorers[0], scorers[1], scorers[2]] : [];
  const restRows = usePodium ? results.players.slice(Math.min(scorers.length, 3), 10) : [];
  // فيه فايز؟ دلّول يرقص والكونفيتي يطلع (المنصة تطلق كونفيتها بنفسها)
  const hasWinner = results.solo ? (results.kind === "mafia" ? results.players.some((p) => p.score > 0) : !!champ) : w === "a" || w === "b";
  // المنصة تشغّل أصواتها بالتدريج. غيرها: «تا-دا» لو فيه فايز، وهبّة لو تعادل
  useEffect(() => {
    if (usePodium) return;
    if (hasWinner) sfx.win();
    else sfx.whoosh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          <div className={hasWinner ? "dance" : ""}>
            <Dallool mood={hasWinner ? "wow" : "think"} className="h-[300px] w-[255px]" />
          </div>
        </div>
        <Celebrate when={hasWinner && !usePodium} big />

        {usePodium ? (
          <Podium podium={podium} rest={restRows} />
        ) : results.solo ? (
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
