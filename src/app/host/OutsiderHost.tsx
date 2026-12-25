"use client";

import { fmtClock } from "@/lib/room";
import { confirmEnd } from "@/components/Dialogs";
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
import { outsiderCategories } from "@/lib/wordbank";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";

type Setup = {
  round: string;
  /** مين يسأل مين: كل دورة ترتيب جديد عشان ما يسألون نفس الناس */
  asks: { from: string; to: string }[];
  players: PlayerMeta[];
  /** واحد أو اثنين برا السالفة (اثنين بس لو ٦ لاعبين أو أكثر) */
  outsiderIds: string[];
  word: string;
  category: (typeof OUTSIDER_CATEGORIES)[number];
};

function makeSetup(
  players: PlayerMeta[],
  categoryId: string | null,
  wanted: number,
): Setup {
  const cats = outsiderCategories();
  const category =
    (categoryId && cats.find((c) => c.id === categoryId)) ||
    cats[Math.floor(Math.random() * cats.length)];
  // كلمة ما انلعبت على هذا الجهاز قبل (لو خلصت نرجع للأقدم)
  const word = unseenFirst(
    "words",
    category.words,
    (w) => `${category.id}:${w}`,
  )[0];
  markSeenIds("words", [`${category.id}:${word}`]);
  const count = wanted >= 2 && players.length >= 6 ? 2 : 1;
  return {
    round: crypto.randomUUID(),
    asks: makeAsks(players.map((p) => p.id)),
    players: shuffle(players),
    outsiderIds: shuffle(players)
      .slice(0, count)
      .map((p) => p.id),
    word,
    category,
  };
}

/** ١٠ دورات أسئلة، كل دورة ترتيب عشوائي، ونحاول ما يتكرر نفس الثنائي (سائل ← مسؤول) */
function makeAsks(ids: string[]) {
  const used = new Set<string>();
  const out: { from: string; to: string }[] = [];
  if (ids.length < 2) return out;
  for (let cycle = 0; cycle < 10; cycle++) {
    let best: { from: string; to: string }[] = [];
    let bestRepeats = Infinity;
    for (let tryNo = 0; tryNo < 40 && bestRepeats > 0; tryNo++) {
      const order = shuffle(ids);
      const pairs = order.map((id, i) => ({ from: id, to: order[(i + 1) % order.length] }));
      const prev = out[out.length - 1];
      // ما يسأل نفس اللي سأله آخر واحد، ولا يبدأ بنفس اللي جاوب تو
      const bad = prev && (pairs[0].from === prev.from || pairs[0].to === prev.from) ? 1 : 0;
      const repeats = pairs.filter((p) => used.has(`${p.from}>${p.to}`)).length + bad;
      if (repeats < bestRepeats) {
        best = pairs;
        bestRepeats = repeats;
      }
    }
    for (const p of best) used.add(`${p.from}>${p.to}`);
    if (used.size >= ids.length * (ids.length - 1)) used.clear();
    out.push(...best);
  }
  return out;
}

type Revote = { candidates: string[]; locked: string[] };

/** كل واحد يصوّت على واحد، أو اثنين لو فيه اثنين برا السالفة */
type Votes = Record<string, string[]>;

function tallyOf(v: Votes) {
  const t: Record<string, number> = {};
  for (const list of Object.values(v)) for (const target of list) t[target] = (t[target] ?? 0) + 1;
  return t;
}
/** الأصوات من الأكثر للأقل (وفي الجولة الثانية: المتعادلين بس) */
function topOf(v: Votes, only: string[] | null) {
  return Object.entries(tallyOf(v))
    .filter(([id]) => !only || only.includes(id))
    .sort((a, b) => b[1] - a[1]);
}
/** ينكشف أكثر واحد (أو اثنين) أصوات، بشرط ما يتعادلون مع اللي بعدهم */
function boundary(top: [string, number][], slots: number) {
  return top
    .filter((e, i) => i < slots && e[1] > (top[slots]?.[1] ?? 0))
    .map((e) => e[0]);
}
function exposedOf(v: Votes, rv: Revote | null, k: number) {
  if (!rv) return boundary(topOf(v, null), k);
  return [
    ...rv.locked,
    ...boundary(topOf(v, rv.candidates), k - rv.locked.length),
  ];
}

/** نقاط زيادة للي برا السالفة لو ما انكشف وخمّن السالفة صح */
const GUESS_BONUS = 2;

type HostProps = {
  ctx: HostContext;
  code: string;
  categoryId: string | null;
  options?: GameOptions;
};

/** عدة جولات: كل جولة كلمة جديدة وبرا السالفة جديد، والنقاط تتجمع */
export default function OutsiderHost(props: HostProps) {
  const [rounds] = useState(() => opt("outsider", props.options, "rounds"));
  const [roundNo, setRoundNo] = useState(1);
  const [totals, setTotals] = useState<Record<string, number>>({});
  return (
    <OutsiderRound
      key={roundNo}
      {...props}
      roundNo={roundNo}
      rounds={rounds}
      totals={totals}
      onNext={(scores) => {
        setTotals((t) => addScores(t, scores));
        setRoundNo((n) => n + 1);
      }}
    />
  );
}

const addScores = (a: Record<string, number>, b: Record<string, number>) => {
  const n = { ...a };
  for (const [id, v] of Object.entries(b)) n[id] = (n[id] ?? 0) + v;
  return n;
};

function OutsiderRound({
  ctx,
  code,
  categoryId,
  options,
  roundNo,
  rounds,
  totals,
  onNext,
}: HostProps & {
  roundNo: number;
  rounds: number;
  totals: Record<string, number>;
  onNext: (scores: Record<string, number>) => void;
}) {
  const lastRound = roundNo >= rounds;
  const [ASK_SECONDS] = useState(() => opt("outsider", options, "seconds"));
  const [setup] = useState(() =>
    makeSetup(ctx.players, categoryId, opt("outsider", options, "outsiders")),
  );
  // اختاروا اثنين برا السالفة بس عددهم أقل من ٦: صار واحد، ونعلمهم
  const [onlyOne] = useState(() => opt("outsider", options, "outsiders") >= 2 && ctx.players.length < 6);
  const [phase, setPhase] = useState<OutsiderState["phase"]>("cards");
  const [readyIds, setReadyIds] = useState<string[]>([]);
  const [askIndex, setAskIndex] = useState(0);
  const [seconds, setSeconds] = useState(ASK_SECONDS);
  const [votes, setVotes] = useState<Votes>({});
  // تخمين كل واحد برا السالفة: صح / غلط / null = ما خمّن (تخطّى)
  const [guess, setGuess] = useState<{
    options: string[];
    results: Record<string, boolean | null>;
  } | null>(null);
  const sentCards = useRef(false);
  const votesRef = useRef<Votes>({});

  const { players, outsiderIds, word, category, round, asks } = setup;
  const isOut = (id: string) => outsiderIds.includes(id);
  const names = (ids: string[]) => ids.map(name).join(" و ");
  const name = (id: string) => {
    const p = players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "؟";
  };
  const ask = asks[askIndex % asks.length];

  // نرسل لكل جوال بطاقته
  const { sendPrivate, onAction, publish, finish } = ctx;
  useEffect(() => {
    if (sentCards.current) return;
    sentCards.current = true;
    for (const p of players) {
      const insider = !isOut(p.id);
      sendPrivate(p.id, {
        kind: "outsider-card",
        round,
        insider,
        word: insider ? word : null,
        category: category.name,
      });
    }
    // isOut مشتق من outsiderIds
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, outsiderIds, word, category, round, sendPrivate]);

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

  // لو التعادل منع الكشف: جولة تصويت ثانية بين المتعادلين بس (مرة وحدة)
  const [revote, setRevote] = useState<Revote | null>(null);
  const [voteRound, setVoteRound] = useState(0);
  /** كم واحد يختار كل لاعب: واحد، أو اثنين لو فيه اثنين برا السالفة (وفي إعادة التصويت: الباقي بس) */
  const picks = revote ? Math.max(1, outsiderIds.length - revote.locked.length) : outsiderIds.length;
  const picksFor = (voter: string) => {
    const pool = revote ? revote.candidates.filter((id) => id !== voter) : players.filter((p) => p.id !== voter);
    return Math.max(1, Math.min(picks, pool.length));
  };

  const tally = tallyOf(votes);
  const exposed = exposedOf(votes, revote, outsiderIds.length);
  const caughtIds = outsiderIds.filter((id) => exposed.includes(id));
  const caught = caughtIds.length > 0;

  /** يقفل التصويت: يكشف، أو يبدأ جولة ثانية لو فيه تعادل */
  const closeVote = useCallback(
    (v: Votes) => {
      if (!revote) {
        const k = outsiderIds.length;
        const top = topOf(v, null);
        const locked = boundary(top, k);
        const s = locked.length;
        if (
          s < k &&
          top[s] &&
          top[s + 1] &&
          top[s][1] > 0 &&
          top[s][1] === top[s + 1][1]
        ) {
          const n = top[s][1];
          setRevote({
            candidates: top.filter((e) => e[1] === n).map((e) => e[0]),
            locked,
          });
          votesRef.current = {};
          setVotes({});
          setVoteRound((r) => r + 1);
          return;
        }
      }
      setPhase("reveal");
    },
    [revote, outsiderIds.length],
  );
  const revealVotes = () => closeVote(votesRef.current);

  const startGuess = () => {
    const options = shuffle([
      word,
      ...shuffle(category.words.filter((w) => w !== word)).slice(0, 5),
    ]);
    setGuess({ options, results: {} });
    setPhase("guess");
  };

  /** تخطّي التخمين: اللي ما خمّن ينحسب ما خمّن */
  const done = useCallback(() => setPhase("done"), []);

  // أفعال الجوالات
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (!players.some((p) => p.id === a.from)) return;
      if (a.type === "ready" && phase === "cards") {
        setReadyIds((r) => (r.includes(a.from) ? r : [...r, a.from]));
      }
      if (a.type === "vote" && phase === "vote" && a.target !== a.from && players.some((p) => p.id === a.target)) {
        const mine = votesRef.current[a.from] ?? [];
        if (revote && !revote.candidates.includes(a.target)) return;
        if (mine.includes(a.target) || mine.length >= picksFor(a.from)) return;
        const nv = { ...votesRef.current, [a.from]: [...mine, a.target] };
        votesRef.current = nv;
        setVotes(nv);
        if (players.every((p) => (nv[p.id]?.length ?? 0) >= picksFor(p.id))) closeVote(nv);
      }
      if (a.type === "guess" && phase === "guess" && isOut(a.from)) {
        setGuess((g) => {
          if (!g || a.from in g.results) return g;
          const results = { ...g.results, [a.from]: a.word === word };
          if (outsiderIds.every((id) => id in results)) setPhase("done");
          return { ...g, results };
        });
      }
    });
    return () => onAction(null);
    // isOut مشتق من outsiderIds
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onAction, phase, players, outsiderIds, word, closeVote, revote]);

  useEffect(() => {
    publish({
      kind: "outsider",
      phase,
      round,
      category: `${category.emoji} ${category.name}`,
      players: players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
      readyIds,
      ask: phase === "ask" ? ask : null,
      votedIds: players.filter((p) => (votes[p.id]?.length ?? 0) >= picksFor(p.id)).map((p) => p.id),
      picks,
      candidates: phase === "vote" ? (revote?.candidates ?? null) : null,
      voteRound,
      tally:
        phase === "reveal" || phase === "guess" || phase === "done"
          ? tally
          : null,
      outsiderIds:
        phase === "reveal" || phase === "guess" || phase === "done"
          ? outsiderIds
          : null,
      word: phase === "done" ? word : null,
      caughtIds:
        phase === "reveal" || phase === "guess" || phase === "done"
          ? caughtIds
          : null,
      guessOptions: phase === "guess" ? (guess?.options ?? null) : null,
      guessedIds: guess ? Object.keys(guess.results) : [],
      guessResults: phase === "done" ? (guess?.results ?? {}) : null,
    });
    // tally وask مشتقين من الحالة نفسها
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    publish,
    phase,
    readyIds,
    askIndex,
    votes,
    guess,
    round,
    revote,
    voteRound,
  ]);

  // كل واحد برا السالفة: يفوز لو ما انكشف، أو انكشف وخمّن السالفة صح
  const won = (id: string) =>
    !caughtIds.includes(id) || guess?.results[id] === true;
  const winners = outsiderIds.filter(won);
  const outsiderWins = winners.length === outsiderIds.length;

  const roundScores = () => {
    const scores: Record<string, number> = {};
    for (const p of players) {
      // ما انكشف: فاز (٣)، ولو خمّن السالفة صح ياخذ ٢ زيادة. انكشف: يفوز بس لو خمّنها
      if (isOut(p.id))
        scores[p.id] = caughtIds.includes(p.id)
          ? guess?.results[p.id]
            ? 3
            : 0
          : 3 + (guess?.results[p.id] ? GUESS_BONUS : 0);
      else scores[p.id] = (votes[p.id] ?? []).filter((t) => isOut(t)).length;
    }
    return scores;
  };

  /** نهاية الجولة: الجاية، أو النتيجة لو هذي الأخيرة */
  const finishGame = () => {
    const thisRound = roundScores();
    if (!lastRound) return onNext(thisRound);
    const scores = addScores(totals, thisRound);
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    for (const p of players) teamScores[p.team] += scores[p.id] ?? 0;
    finish({
      kind: "outsider",
      // أكثر من جولة: شاشة النتيجة تعلن صاحب أكثر نقاط
      headline: rounds > 1 ? undefined : outsiderWins
        ? `${names(outsiderIds)} ${outsiderIds.length > 1 ? "فازوا وهم" : "فاز وهو"} برا السالفة! 😎`
        : winners.length
          ? caughtIds.includes(winners[0])
            ? `كشفتوهم، بس ${name(winners[0])} خمّن السالفة! 😏`
            : `كشفتوا واحد، و${name(winners[0])} فلت! 😏`
          : `كشفتوا ${names(outsiderIds)}! 🎉`,
      teamScores,
      players: players
        .map((p) => ({
          id: p.id,
          name: p.name,
          emoji: p.emoji,
          team: p.team,
          score: scores[p.id] ?? 0,
        }))
        .sort((a, b) => b.score - a.score),
      solo: true,
    });
  };

  /** إنهاء قبل الوقت: لو اللعبة خلصت نحسب عادي، وإلا محد ياخذ نقاط ونقول مين كان برا السالفة */
  const endNow = () => {
    // الجولة خلصت: تنحسب، والجولات اللي قبلها محسوبة دايم
    const scores = phase === "done" ? addScores(totals, roundScores()) : totals;
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    finish({
      kind: "outsider",
      headline:
        phase === "done"
          ? undefined
          : `انتهت قبل وقتها: برا السالفة ${outsiderIds.length > 1 ? "كانوا" : "كان"} ${names(outsiderIds)} 🕵️`,
      teamScores,
      players: players
        .map((p) => ({
          id: p.id,
          name: p.name,
          emoji: p.emoji,
          team: p.team,
          score: scores[p.id] ?? 0,
        }))
        .sort((a, b) => b.score - a.score),
      solo: true,
    });
  };

  return (
    <HostShell
      title="🕵️ برا السالفة"
      code={code}
      right={
        <span className="flex items-center gap-2">
        {rounds > 1 && (
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            جولة {ar(roundNo)} من {ar(rounds)}
          </span>
        )}
        <button
          type="button"
          onClick={() => confirmEnd(endNow)()}
          className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand"
        >
          ننهيها ⏹️
        </button>
        </span>
      }
    >
      <div className="flex flex-1 flex-wrap items-center justify-center gap-10">
        <div className="flex flex-col items-center gap-2">
          <span className="rotate-2 rounded-[24px_24px_24px_6px] bg-white px-5 py-3 text-2xl font-medium">
            {phase === "cards" && "شوفوا جوالاتكم بدون ما أحد يشوف 🤫"}
            {phase === "ask" && "اسألوا بعض عن السالفة… بس لا تفضحونها! 👀"}
            {phase === "vote" && "صوّتوا من جوالاتكم 🗳️"}
            {phase === "reveal" &&
              (outsiderIds.length > 1
                ? caughtIds.length === 2
                  ? "كشفتوهم! بس عندهم فرصة أخيرة 😏"
                  : caughtIds.length === 1
                    ? "كشفتوا واحد، والثاني فلت! 😏"
                    : "فلتوا منكم! 😂 بس السالفة ما تنكشف للحين"
                : caught
                  ? "كشفتوه! بس عنده فرصة أخيرة 😏"
                  : "فلت منكم! 😂 بس السالفة ما تنكشف للحين")}
            {phase === "guess" &&
              (outsiderIds.length > 1
                ? "يا برا السالفة، خمّنوا الكلمة من جوالاتكم!"
                : "يا برا السالفة، خمّن الكلمة من جوالك!")}
            {phase === "done" &&
              (outsiderWins
                ? outsiderIds.length > 1
                  ? "برا السالفة فازوا! 😎"
                  : caughtIds.length
                    ? "انكشف، بس خمّن السالفة وفاز! 😱"
                    : "فلت منكم وفاز! 😎"
                : "مبروك، كشفتوه! 🎉")}
          </span>
          <Dallool
            mood={
              phase === "done"
                ? "wow"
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
            {outsiderIds.length > 1 && " · 🕵️🕵️ فيه اثنين برا السالفة"}
          </span>

          {phase === "cards" && (
            <>
              <h1 className="font-display text-5xl">كل واحد يشوف بطاقته 📱</h1>
              {onlyOne && (
                <p className="rounded-2xl bg-white px-4 py-2 text-lg">
                  🕵️ اخترتوا اثنين برا السالفة، بس هذا يحتاج ٦ لاعبين أو أكثر، فصار واحد بس
                </p>
              )}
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
                ⏱️ {fmtClock(seconds)}
              </span>
              <h1 className="font-display text-6xl leading-tight">
                {name(ask.from)} <span className="text-shemagh">يسأل</span>{" "}
                {name(ask.to)}
              </h1>
              <p className="text-xl">
                سؤال واحد عن السالفة، والجواب لازم تفهمونه أنتم، ويلخبط اللي
                برا السالفة.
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
              {revote && (
                <p className="-rotate-1 self-start rounded-[18px] bg-saffron px-5 py-2 text-2xl font-medium">
                  ⚖️ تعادل! صوّتوا مرة ثانية بين: {names(revote.candidates)}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {players.map((p) => (
                  <span
                    key={p.id}
                    className={`rounded-2xl px-4 py-2 text-xl ${votes[p.id]?.length ? "bg-mint" : "bg-white opacity-60"}`}
                  >
                    {p.emoji} {p.name} {(votes[p.id]?.length ?? 0) >= picksFor(p.id) ? "✅ صوّت" : votes[p.id]?.length ? "١ من ٢" : "⏳"}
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
                برا السالفة {outsiderIds.length > 1 ? "كانوا" : "كان"}:{" "}
                <span className="text-shemagh">{names(outsiderIds)}</span>
              </h1>
              <div className="flex flex-col gap-2">
                {players
                  .map((p) => ({ p, n: tally[p.id] ?? 0 }))
                  .sort((a, b) => b.n - a.n)
                  .map(({ p, n }) => (
                    <div
                      key={p.id}
                      className={`flex items-center gap-3 rounded-2xl px-4 py-2 text-xl ${isOut(p.id) ? "bg-saffron" : "bg-white"}`}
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
                  {outsiderIds.length > 1
                    ? "يخمّنون السالفة من جوالاتهم ←"
                    : caught
                      ? "فرصته الأخيرة: يخمّن السالفة ←"
                      : `يخمّن السالفة من أجوبتكم، ولو جابها +${ar(GUESS_BONUS)} ←`}
                </button>
              )}
              {phase === "guess" && (
                <>
                  <p className="text-2xl">
                    ⏳ ننتظر{" "}
                    {names(
                      outsiderIds.filter(
                        (id) => !(id in (guess?.results ?? {})),
                      ),
                    )}{" "}
                    يخمّن من جواله…
                  </p>
                  <button
                    type="button"
                    onClick={done}
                    className="self-start text-[15px] opacity-70"
                  >
                    تخطّ التخمين واكشف السالفة
                  </button>
                </>
              )}
              {phase === "done" && (
                <>
                  <p className="-rotate-1 self-start rounded-[22px] bg-cardamom px-6 py-3 font-display text-4xl text-white">
                    السالفة: {word}
                  </p>
                  {outsiderIds.map((id) =>
                    guess?.results[id] == null ? null : (
                      <p key={id} className="text-2xl">
                        {outsiderIds.length > 1 && `${name(id)}: `}
                        {guess.results[id]
                          ? caughtIds.includes(id)
                            ? "خمّنها صح! 😱"
                            : `خمّنها صح بعد! +${ar(GUESS_BONUS)} 😱`
                          : caughtIds.includes(id)
                            ? "خمّنها غلط! 😅"
                            : "ما عرف السالفة، بس فلت 😎"}
                      </p>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={finishGame}
                    className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                  >
                    {lastRound ? "النتيجة 🏆" : `الجولة ${ar(roundNo + 1)} ←`}
                  </button>
                  {rounds > 1 && (
                    <div className="flex flex-wrap gap-2 text-lg">
                      {(() => {
                        const now = addScores(totals, roundScores());
                        return [...players]
                          .sort((a, b) => (now[b.id] ?? 0) - (now[a.id] ?? 0))
                          .map((p) => (
                            <span key={p.id} className="rounded-2xl bg-white px-3 py-1">
                              {p.emoji} {p.name}: <b>{ar(now[p.id] ?? 0)}</b>
                            </span>
                          ));
                      })()}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </HostShell>
  );
}
