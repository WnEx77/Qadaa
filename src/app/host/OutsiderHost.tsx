"use client";

import { isPaused } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import {
  type OutsiderState,
  type PlayerAction,
  type PlayerMeta,
  type TeamId,
  ar,
} from "@/lib/room";
import { OUTSIDER_CATEGORIES, shuffle } from "@/lib/words";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";

type Setup = {
  round: string;
  players: PlayerMeta[];
  outsiderId: string;
  word: string;
  category: (typeof OUTSIDER_CATEGORIES)[number];
};

function makeSetup(players: PlayerMeta[], categoryId: string | null): Setup {
  const category = categoryId
    ? OUTSIDER_CATEGORIES.find((c) => c.id === categoryId)!
    : OUTSIDER_CATEGORIES[
        Math.floor(Math.random() * OUTSIDER_CATEGORIES.length)
      ];
  // كلمة ما انلعبت على هذا الجهاز قبل (لو خلصت نرجع للأقدم)
  const word = unseenFirst(
    "words",
    category.words,
    (w) => `${category.id}:${w}`,
  )[0];
  markSeenIds("words", [`${category.id}:${word}`]);
  const outsider = players[Math.floor(Math.random() * players.length)];
  return {
    round: crypto.randomUUID(),
    players: shuffle(players),
    outsiderId: outsider.id,
    word,
    category,
  };
}

/** نقاط زيادة للي برا السالفة لو ما انكشف وخمّن السالفة صح */
const GUESS_BONUS = 2;

export default function OutsiderHost({
  ctx,
  code,
  categoryId,
  options,
}: {
  ctx: HostContext;
  code: string;
  categoryId: string | null;
  options?: GameOptions;
}) {
  const [ASK_SECONDS] = useState(() => opt("outsider", options, "seconds"));
  const [setup] = useState(() => makeSetup(ctx.players, categoryId));
  const [phase, setPhase] = useState<OutsiderState["phase"]>("cards");
  const [readyIds, setReadyIds] = useState<string[]>([]);
  const [askIndex, setAskIndex] = useState(0);
  const [seconds, setSeconds] = useState(ASK_SECONDS);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [guess, setGuess] = useState<{
    options: string[];
    correct: boolean | null;
  } | null>(null);
  const sentCards = useRef(false);
  const votesRef = useRef<Record<string, string>>({});

  const { players, outsiderId, word, category, round } = setup;
  const name = (id: string) => {
    const p = players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "؟";
  };
  const asks = players.map((p, i) => ({
    from: p.id,
    to: players[(i + 1) % players.length].id,
  }));
  const ask = asks[askIndex % asks.length];

  // نرسل لكل جوال بطاقته
  const { sendPrivate, onAction, publish, finish } = ctx;
  useEffect(() => {
    if (sentCards.current) return;
    sentCards.current = true;
    for (const p of players) {
      const insider = p.id !== outsiderId;
      sendPrivate(p.id, {
        kind: "outsider-card",
        round,
        insider,
        word: insider ? word : null,
        category: category.name,
      });
    }
  }, [players, outsiderId, word, category, round, sendPrivate]);

  useEffect(
    () => () => players.forEach((p) => sendPrivate(p.id, null)),
    [players, sendPrivate],
  );

  useEffect(() => {
    if (phase !== "ask") return;
    const t = setInterval(
      () => !isPaused() && setSeconds((s) => Math.max(0, s - 1)),
      1000,
    );
    return () => clearInterval(t);
  }, [phase]);

  const tally = (() => {
    const t: Record<string, number> = {};
    for (const target of Object.values(votes)) t[target] = (t[target] ?? 0) + 1;
    return t;
  })();
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  const caught =
    top.length > 0 &&
    top[0][0] === outsiderId &&
    (top.length < 2 || top[1][1] < top[0][1]);

  const revealVotes = useCallback(() => setPhase("reveal"), []);

  const startGuess = () => {
    const options = shuffle([
      word,
      ...shuffle(category.words.filter((w) => w !== word)).slice(0, 5),
    ]);
    setGuess({ options, correct: null });
    setPhase("guess");
  };

  const done = useCallback((guessCorrect: boolean | null) => {
    setGuess((g) => (g ? { ...g, correct: guessCorrect } : g));
    setPhase("done");
  }, []);

  // أفعال الجوالات
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (!players.some((p) => p.id === a.from)) return;
      if (a.type === "ready" && phase === "cards") {
        setReadyIds((r) => (r.includes(a.from) ? r : [...r, a.from]));
      }
      if (
        a.type === "vote" &&
        phase === "vote" &&
        a.target !== a.from &&
        !votesRef.current[a.from]
      ) {
        const nv = { ...votesRef.current, [a.from]: a.target };
        votesRef.current = nv;
        setVotes(nv);
        if (players.every((p) => nv[p.id])) setPhase("reveal");
      }
      if (a.type === "guess" && phase === "guess" && a.from === outsiderId) {
        done(a.word === word);
      }
    });
    return () => onAction(null);
  }, [onAction, phase, players, outsiderId, word, done]);

  useEffect(() => {
    publish({
      kind: "outsider",
      phase,
      round,
      category: `${category.emoji} ${category.name}`,
      players: players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
      readyIds,
      ask: phase === "ask" ? ask : null,
      votedIds: Object.keys(votes),
      tally:
        phase === "reveal" || phase === "guess" || phase === "done"
          ? tally
          : null,
      outsiderId:
        phase === "reveal" || phase === "guess" || phase === "done"
          ? outsiderId
          : null,
      word: phase === "done" ? word : null,
      caught:
        phase === "reveal" || phase === "guess" || phase === "done"
          ? caught
          : null,
      guessOptions: phase === "guess" ? (guess?.options ?? null) : null,
      guessCorrect: phase === "done" ? (guess?.correct ?? null) : null,
    });
    // tally وask مشتقين من الحالة نفسها
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, phase, readyIds, askIndex, votes, guess, round]);

  const outsiderWins = !caught || guess?.correct === true;

  const finishGame = () => {
    const scores: Record<string, number> = {};
    for (const p of players) {
      // ما انكشف: فاز (٣)، ولو خمّن السالفة صح ياخذ ٢ زيادة. انكشف: يفوز بس لو خمّنها
      if (p.id === outsiderId)
        scores[p.id] = caught
          ? guess?.correct
            ? 3
            : 0
          : 3 + (guess?.correct ? GUESS_BONUS : 0);
      else scores[p.id] = votes[p.id] === outsiderId ? 1 : 0;
    }
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    for (const p of players) teamScores[p.team] += scores[p.id];
    finish({
      kind: "outsider",
      headline: outsiderWins
        ? `${name(outsiderId)} فاز وهو برا السالفة! 😎`
        : `كشفتوا ${name(outsiderId)}! 🎉`,
      teamScores,
      players: players
        .map((p) => ({
          id: p.id,
          name: p.name,
          emoji: p.emoji,
          team: p.team,
          score: scores[p.id],
        }))
        .sort((a, b) => b.score - a.score),
      solo: true,
    });
  };

  /** إنهاء قبل الوقت: لو اللعبة خلصت نحسب عادي، وإلا محد ياخذ نقاط ونقول مين كان برا السالفة */
  const endNow = () => {
    if (phase === "done") return finishGame();
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    finish({
      kind: "outsider",
      headline: `انتهت قبل وقتها: برا السالفة كان ${name(outsiderId)} 🕵️`,
      teamScores,
      players: players.map((p) => ({
        id: p.id,
        name: p.name,
        emoji: p.emoji,
        team: p.team,
        score: 0,
      })),
      solo: true,
    });
  };

  return (
    <HostShell
      title="🕵️ برا السالفة"
      code={code}
      right={
        <button
          type="button"
          onClick={endNow}
          className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand"
        >
          إنهاء
        </button>
      }
    >
      <div className="flex flex-1 flex-wrap items-center justify-center gap-10">
        <div className="flex flex-col items-center gap-2">
          <span className="rotate-2 rounded-[24px_24px_24px_6px] bg-white px-5 py-3 text-2xl font-medium">
            {phase === "cards" && "شوفوا جوالاتكم بدون ما أحد يشوف 🤫"}
            {phase === "ask" && "اسألوا بعض عن السالفة… بس لا تفضحونها! 👀"}
            {phase === "vote" && "صوّتوا من جوالاتكم 🗳️"}
            {phase === "reveal" &&
              (caught
                ? "كشفتوه! بس عنده فرصة أخيرة 😏"
                : "فلت منكم! 😂 بس السالفة ما تنكشف للحين")}
            {phase === "guess" && "يا برا السالفة، خمّن الكلمة من جوالك!"}
            {phase === "done" &&
              (outsiderWins ? "برا السالفة فاز! 😎" : "مبروك، كشفتوه! 🎉")}
          </span>
          <Dallool
            mood={
              phase === "done"
                ? outsiderWins
                  ? "sad"
                  : "wow"
                : phase === "reveal"
                  ? "wow"
                  : "think"
            }
            className="h-[260px] w-[220px]"
          />
        </div>

        <div className="flex min-w-[340px] max-w-[640px] flex-1 flex-col gap-4">
          <span className="self-start rounded-full bg-coffee px-4 py-1.5 text-lg text-paper">
            الفئة: {category.emoji} {category.name}
          </span>

          {phase === "cards" && (
            <>
              <h1 className="font-display text-5xl">كل واحد يشوف بطاقته 📱</h1>
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <span
                    key={p.id}
                    className={`rounded-2xl px-4 py-2 text-xl ${readyIds.includes(p.id) ? "bg-mint" : "bg-white opacity-60"}`}
                  >
                    {p.emoji} {p.name} {readyIds.includes(p.id) ? "✅" : "⏳"}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPhase("ask")}
                className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                {readyIds.length >= players.length
                  ? "يلا نبدأ الأسئلة ←"
                  : "نبدأ بدون انتظار ←"}
              </button>
            </>
          )}

          {phase === "ask" && (
            <>
              <span className="self-start rounded-full bg-white px-4 py-1.5 text-xl">
                ⏱️ {ar(Math.floor(seconds / 60))}:
                {String(seconds % 60).padStart(2, "0")}
              </span>
              <h1 className="font-display text-6xl leading-tight">
                {name(ask.from)} <span className="text-shemagh">يسأل</span>{" "}
                {name(ask.to)}
              </h1>
              <p className="text-xl">
                سؤال واحد عن السالفة، والجواب لازم يكون واضح لكم ومبهم لبرا
                السالفة.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setAskIndex((i) => i + 1)}
                  className="rounded-[18px] bg-white px-6 py-3 font-display text-2xl"
                >
                  السؤال الجاي ←
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("vote")}
                  className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                >
                  خلاص، نصوّت 🗳️
                </button>
              </div>
            </>
          )}

          {phase === "vote" && (
            <>
              <h1 className="font-display text-5xl">مين برا السالفة؟ 🗳️</h1>
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <span
                    key={p.id}
                    className={`rounded-2xl px-4 py-2 text-xl ${votes[p.id] ? "bg-mint" : "bg-white opacity-60"}`}
                  >
                    {p.emoji} {p.name} {votes[p.id] ? "✅ صوّت" : "⏳"}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={revealVotes}
                className="self-start rounded-[18px] bg-white px-6 py-3 font-display text-2xl"
              >
                اكشف الأصوات ←
              </button>
            </>
          )}

          {(phase === "reveal" || phase === "guess" || phase === "done") && (
            <>
              <h1 className="font-display text-5xl">
                برا السالفة كان:{" "}
                <span className="text-shemagh">{name(outsiderId)}</span>
              </h1>
              <div className="flex flex-col gap-2">
                {players
                  .map((p) => ({ p, n: tally[p.id] ?? 0 }))
                  .sort((a, b) => b.n - a.n)
                  .map(({ p, n }) => (
                    <div
                      key={p.id}
                      className={`flex items-center gap-3 rounded-2xl px-4 py-2 text-xl ${p.id === outsiderId ? "bg-saffron" : "bg-white"}`}
                    >
                      <span className="flex-1">
                        {p.emoji} {p.name}
                      </span>
                      <span>{"🗳️".repeat(n) || "—"}</span>
                    </div>
                  ))}
              </div>
              {phase === "reveal" && (
                <button
                  type="button"
                  onClick={startGuess}
                  className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                >
                  {caught
                    ? "فرصته الأخيرة: يخمّن السالفة ←"
                    : `يخمّن السالفة من أجوبتكم، ولو جابها +${ar(GUESS_BONUS)} ←`}
                </button>
              )}
              {phase === "guess" && (
                <>
                  <p className="text-2xl">
                    ⏳ ننتظر {name(outsiderId)} يخمّن من جواله…
                  </p>
                  <button
                    type="button"
                    onClick={() => done(null)}
                    className="self-start text-[15px] opacity-70"
                  >
                    تخطّى التخمين واكشف السالفة
                  </button>
                </>
              )}
              {phase === "done" && (
                <>
                  <p className="-rotate-1 self-start rounded-[22px] bg-cardamom px-6 py-3 font-display text-4xl text-white">
                    السالفة: {word}
                  </p>
                  {guess?.correct != null && (
                    <p className="text-2xl">
                      {guess.correct
                        ? caught
                          ? "وخمّنها صح! 😱"
                          : `وخمّنها صح بعد! +${ar(GUESS_BONUS)} 😱`
                        : "وخمّنها غلط! 😅"}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={finishGame}
                    className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                  >
                    النتيجة 🏆
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </HostShell>
  );
}
