"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { type GameOptions, opt } from "@/lib/options";
import {
  type PlayerAction,
  type TeamId,
  type WhoisState,
  ar,
} from "@/lib/room";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import { sfx } from "@/lib/sound";
import { WHOIS_QUESTIONS } from "@/lib/whois";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const AUTO_NEXT = 10;
const titlesWord = (n: number) =>
  n === 1
    ? "لقب واحد"
    : n === 2
      ? "لقبين"
      : n <= 10
        ? `${ar(n)} ألقاب`
        : `${ar(n)} لقب`;

export default function WhoisHost({
  ctx,
  code,
  options,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
}) {
  const { onAction, publish, finish } = ctx;
  const [setup] = useState(() => ({
    seconds: opt("whois", options, "seconds"),
    open: opt("whois", options, "open") === 1,
    questions: unseenFirst("whois", WHOIS_QUESTIONS, (q) => q.id).slice(
      0,
      opt("whois", options, "count"),
    ),
    players: ctx.players.map((p) => ({
      id: p.id,
      name: p.name,
      emoji: p.emoji,
      team: p.team,
    })),
  }));
  const { seconds, open, questions, players } = setup;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<WhoisState["phase"]>("question");
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [secsLeft, setSecsLeft] = useState(seconds);
  const [nextIn, setNextIn] = useState(AUTO_NEXT);
  const [titles, setTitles] = useState<Record<string, string[]>>({});
  const votesRef = useRef<Record<string, string>>({});
  const q = questions[index];

  // اللي حاضرين الحين: لو أحد طلع ما ننتظر صوته
  const presentIds = players
    .filter((p) => ctx.players.some((x) => x.id === p.id))
    .map((p) => p.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });

  const name = (id: string) => {
    const p = players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "؟";
  };

  const tally: Record<string, number> = {};
  for (const t of Object.values(votes)) tally[t] = (tally[t] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(tally));
  const winners =
    top > 0 ? Object.keys(tally).filter((id) => tally[id] === top) : [];

  // الكشف: اللقب يروح للفايزين مرة وحدة لكل سؤال
  const awarded = useRef(-1);
  const indexRef = useRef(0);
  useEffect(() => {
    indexRef.current = index;
  });
  const reveal = useCallback(() => {
    const i = indexRef.current;
    if (awarded.current === i) return;
    awarded.current = i;
    const question = questions[i];
    markSeenIds("whois", [question.id]);
    sfx.correct();
    const t: Record<string, number> = {};
    for (const target of Object.values(votesRef.current))
      t[target] = (t[target] ?? 0) + 1;
    const best = Math.max(0, ...Object.values(t));
    const won = best > 0 ? Object.keys(t).filter((id) => t[id] === best) : [];
    if (won.length)
      setTitles((old) => {
        const nxt = { ...old };
        for (const w of won) nxt[w] = [...(nxt[w] ?? []), question.title];
        return nxt;
      });
    setPhase("reveal");
  }, [questions]);

  // مؤقت التصويت
  useEffect(() => {
    if (phase !== "question") return;
    const endsAt = gameNow() + seconds * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left === 0) reveal();
    }, 250);
    return () => clearInterval(t);
  }, [phase, index, seconds, reveal]);

  const next = useCallback(() => {
    if (index + 1 >= questions.length) {
      setPhase("over");
      return;
    }
    votesRef.current = {};
    setVotes({});
    setSecsLeft(seconds);
    setNextIn(AUTO_NEXT);
    setIndex((i) => i + 1);
    setPhase("question");
  }, [index, questions.length, seconds]);

  // السؤال الجاي يجي لحاله بعد شوي
  useEffect(() => {
    if (phase !== "reveal") return;
    const endsAt = gameNow() + AUTO_NEXT * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setNextIn(left);
      if (left === 0) {
        clearInterval(t);
        next();
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase, next]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type !== "whois-vote" || a.qid !== q.id || a.from === a.target)
        return;
      if (
        !players.some((p) => p.id === a.from) ||
        !players.some((p) => p.id === a.target)
      )
        return;
      if (votesRef.current[a.from]) return;
      const nv = { ...votesRef.current, [a.from]: a.target };
      votesRef.current = nv;
      setVotes(nv);
      if (presentRef.current.every((id) => nv[id])) reveal();
    });
    return () => onAction(null);
  }, [onAction, q.id, players, reveal]);

  useEffect(() => {
    const shown = phase !== "question";
    publish({
      kind: "whois",
      phase,
      index,
      total: questions.length,
      qid: q.id,
      question: q.q,
      title: q.title,
      players: players.map(({ id, name, emoji }) => ({ id, name, emoji })),
      votedIds: Object.keys(votes),
      secsLeft,
      tally: shown ? tally : null,
      winners: shown ? winners : null,
      votes: shown && open ? votes : null,
      titles,
    });
    // tally وwinners مشتقين من votes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, phase, index, votes, secsLeft, titles]);

  const finishGame = () => {
    const score = (id: string) => titles[id]?.length ?? 0;
    const sorted = [...players].sort((a, b) => score(b.id) - score(a.id));
    const best = sorted[0];
    const tied = sorted.length > 1 && score(sorted[1].id) === score(best?.id ?? "");
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    finish({
      kind: "whois",
      headline:
        best && score(best.id) && tied
          ? `🤝 تعادل! كل واحد أخذ ${titlesWord(score(best.id))}`
          : best && score(best.id)
          ? `👑 ${best.emoji} ${best.name} أخذ ${titlesWord(score(best.id))}`
          : undefined,
      teamScores,
      players: players
        .map((p) => ({ ...p, score: score(p.id) }))
        .sort((a, b) => b.score - a.score),
      solo: true,
    });
  };

  const ranked = players
    .map((p) => ({ p, n: tally[p.id] ?? 0 }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const maxVotes = Math.max(1, ...ranked.map((r) => r.n));

  return (
    <HostShell
      title="👀 مين فينا؟"
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            سؤال {ar(Math.min(index + 1, questions.length))} من{" "}
            {ar(questions.length)}
          </span>
          <button
            type="button"
            onClick={() => confirmEnd(finishGame)()}
            className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand"
          >
            ننهيها ⏹️
          </button>
        </span>
      }
    >
      {phase === "question" && (
        <RoundSplash key={`q${index}`} text={`سؤال ${ar(index + 1)}`} />
      )}

      {phase === "question" && (
        <div
          key={`q${index}`}
          className="anim-in flex flex-1 flex-col items-center justify-center gap-6 text-center"
        >
          <Dallool mood="think" className="h-[190px] w-[160px]" />
          <h1 className="max-w-[1000px] font-display text-[clamp(40px,5.5vw,76px)] leading-tight">
            {q.q}
          </h1>
          <span className="rounded-full bg-saffron px-5 py-2 text-2xl font-medium">
            اللي ياخذ أكثر أصوات ياخذ لقب «{q.title}»
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            {players.map((p) => (
              <span
                key={p.id}
                className={`rounded-2xl px-4 py-2 text-xl ${votes[p.id] ? "bg-mint" : "bg-white opacity-60"}`}
              >
                {p.emoji} {p.name} {votes[p.id] ? "✅" : "⏳"}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}
            >
              ⏱️ {ar(secsLeft)}
            </span>
            <button
              type="button"
              onClick={reveal}
              className="rounded-full bg-white px-5 py-3 font-medium"
            >
              اكشف الحين
            </button>
          </div>
        </div>
      )}

      {phase === "reveal" && (
        <div className="anim-in flex flex-1 flex-wrap items-center justify-center gap-10">
          <div className="flex flex-col items-center gap-3 text-center">
            <h2 className="max-w-[520px] font-display text-4xl leading-snug">
              {q.q}
            </h2>
            {winners.length ? (
              <>
                <Dallool mood="wow" className="h-[170px] w-[144px]" />
                <span className="pop-in rounded-[24px] bg-saffron px-6 py-4 font-display text-5xl">
                  {q.title}
                </span>
                <span className="font-display text-4xl">
                  {winners.map(name).join(" و ")}
                </span>
              </>
            ) : (
              <>
                <Dallool mood="sad" className="h-[170px] w-[144px]" />
                <span className="font-display text-3xl">محد صوّت! 😅</span>
              </>
            )}
          </div>
          <div className="flex min-w-[340px] max-w-[560px] flex-1 flex-col gap-3">
            {ranked.map(({ p, n }) => (
              <div key={p.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-2xl">
                  <span className="font-medium">
                    {winners.includes(p.id) ? "👑 " : ""}
                    {p.emoji} {p.name}
                  </span>
                  <span className="font-display">{ar(n)}</span>
                </div>
                <div className="h-6 overflow-hidden rounded-full bg-white">
                  <div
                    className={`h-full rounded-full ${winners.includes(p.id) ? "bg-shemagh" : "bg-saffron"}`}
                    style={{
                      width: `${(n / maxVotes) * 100}%`,
                      transition: "width 600ms ease",
                    }}
                  />
                </div>
                {open && (
                  <span className="text-[15px] opacity-80">
                    صوّت له:{" "}
                    {Object.entries(votes)
                      .filter(([, t]) => t === p.id)
                      .map(([from]) => name(from))
                      .join("، ")}
                  </span>
                )}
              </div>
            ))}
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={next}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                {index + 1 >= questions.length
                  ? "الألقاب كلها 🏆"
                  : "السؤال الجاي ←"}
              </button>
              <span className="opacity-70">يكمل لحاله بعد {ar(nextIn)}</span>
            </div>
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <h1 className="font-display text-5xl">ألقاب الليلة 🏆</h1>
          <div className="grid w-full max-w-[1000px] grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
            {[...players]
              .sort(
                (a, b) =>
                  (titles[b.id]?.length ?? 0) - (titles[a.id]?.length ?? 0),
              )
              .map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col gap-2 rounded-[24px] bg-white p-4"
                >
                  <span className="font-display text-3xl">
                    {p.emoji} {p.name}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(titles[p.id] ?? []).map((t, i) => (
                      <span key={i} className="rounded-full bg-sand px-3 py-1">
                        {t}
                      </span>
                    ))}
                    {!titles[p.id]?.length && (
                      <span className="opacity-60">فلت من الألقاب 😇</span>
                    )}
                  </div>
                </div>
              ))}
          </div>
          <button
            type="button"
            onClick={finishGame}
            className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
          >
            النتيجة 🏆
          </button>
        </div>
      )}
    </HostShell>
  );
}
