"use client";

import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import ReportButton from "@/components/ReportButton";
import { type Category, fetchQuestions, markSeen } from "@/lib/questions";
import {
  BOARD_DIFFICULTY,
  BOARD_VALUES,
  type BoardState,
  type CellStatus,
  type Helpers,
  type PlayerAction,
  type TeamId,
  ar,
  otherTeam,
} from "@/lib/room";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";
import { recordAnswers } from "@/lib/stats";

type QA = { id: string; question: string; answer: string };
const ROWS = BOARD_VALUES.length;
const FULL_HELPERS: Helpers = { double: true, block: true, swap: true };

/** يجيب ٣ أسئلة لكل صعوبة في كل فئة: اثنين للوحة وواحد احتياط لـ«تغيير السؤال» */
async function loadBoard(categories: Category[]) {
  const grid: QA[][] = [];
  const spares: QA[][][] = [];
  await Promise.all(
    categories.map(async (c, ci) => {
      const byDiff = await Promise.all([1, 2, 3].map((d) => fetchQuestions(c.id, 3, d as 1 | 2 | 3)));
      const pool = byDiff.map((list) => list.map((q) => ({ id: q.id, question: q.question, answer: q.answer })));
      grid[ci] = BOARD_DIFFICULTY.map((d, row) => pool[d - 1][row % 2] ?? pool[d - 1][0]);
      spares[ci] = pool.map((list) => list.slice(2));
    }),
  );
  return { grid, spares };
}

export default function BoardHost({
  ctx,
  code,
  categories,
  options,
}: {
  ctx: HostContext;
  code: string;
  categories: Category[];
  options?: GameOptions;
}) {
  const ANSWER_SECONDS = opt("board", options, "seconds");
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<BoardState["phase"]>("loading");
  const [cells, setCells] = useState<CellStatus[][]>(() => categories.map(() => Array(ROWS).fill(null)));
  const [turn, setTurn] = useState<TeamId>("a");
  const [scores, setScores] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const [helpers, setHelpers] = useState<Record<TeamId, Helpers>>({ a: { ...FULL_HELPERS }, b: { ...FULL_HELPERS } });
  const [doubleArmed, setDoubleArmed] = useState(false);
  const [current, setCurrent] = useState<BoardState["current"]>(null);
  const [currentQA, setCurrentQA] = useState<QA | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [lastResult, setLastResult] = useState<BoardState["lastResult"]>(null);
  const [seconds, setSeconds] = useState(ANSWER_SECONDS);
  const grid = useRef<QA[][]>([]);
  const spares = useRef<QA[][][]>([]);
  const judged = useRef(new Set<string>());

  useEffect(() => {
    loadBoard(categories)
      .then((b) => {
        grid.current = b.grid;
        spares.current = b.spares;
        markSeen(b.grid.flat().filter(Boolean).map((q) => q.id));
        setPhase("pick");
      })
      .catch(() => setError(true));
  }, [categories]);

  const teamName = (t: TeamId) => {
    const x = ctx.teams.find((y) => y.id === t)!;
    return `${x.emoji} ${x.name}`;
  };

  const open = (cat: number, row: number) => {
    if (phase !== "pick" || cells[cat][row] !== null) return;
    const qa = grid.current[cat]?.[row];
    if (!qa) return;
    if (doubleArmed) setHelpers((h) => ({ ...h, [turn]: { ...h[turn], double: false } }));
    setCurrent({ cat, row, value: BOARD_VALUES[row], question: qa.question, blocked: null, doubled: doubleArmed });
    setCurrentQA(qa);
    setDoubleArmed(false);
    setShowAnswer(false);
    setSeconds(ANSWER_SECONDS);
    setPhase("question");
  };

  const block = () => {
    if (!current || !helpers[turn].block) return;
    setHelpers((h) => ({ ...h, [turn]: { ...h[turn], block: false } }));
    setCurrent({ ...current, blocked: otherTeam(turn) });
  };

  const swap = () => {
    if (!current || !helpers[turn].swap) return;
    const d = BOARD_DIFFICULTY[current.row] - 1;
    const pool = spares.current[current.cat]?.[d] ?? [];
    const fresh = pool.shift();
    if (!fresh) return;
    setHelpers((h) => ({ ...h, [turn]: { ...h[turn], swap: false } }));
    markSeen([fresh.id]);
    setCurrentQA(fresh);
    setCurrent({ ...current, question: fresh.question });
    setShowAnswer(false);
    setSeconds(ANSWER_SECONDS);
  };

  const judge = useCallback(
    (winner: TeamId | "none") => {
      if (phase !== "question" || !current) return;
      if (winner !== "none" && winner === current.blocked) return;
      const key = `${current.cat}-${current.row}`;
      if (judged.current.has(key)) return;
      judged.current.add(key);
      if (currentQA) recordAnswers([{ id: currentQA.id, answers: 1, correct: winner === "none" ? 0 : 1 }]);
      const points = winner === "none" ? 0 : current.value * (winner === turn && current.doubled ? 2 : 1);
      if (winner !== "none") setScores((s) => ({ ...s, [winner]: s[winner] + points }));
      setCells((c) => c.map((col, ci) => col.map((v, ri) => (ci === current.cat && ri === current.row ? winner : v))));
      setLastResult({ winner, points });
      if (winner === "none") sfx.wrong();
      else sfx.correct();
      setShowAnswer(true);
      setPhase("reveal");
    },
    [phase, current, turn, currentQA],
  );

  const { finish, players } = { finish: ctx.finish, players: ctx.players };
  const endGame = useCallback(() => {
    finish({
      kind: "board",
      teamScores: scores,
      players: players.map((p) => ({ name: p.name, emoji: p.emoji, team: p.team, score: scores[p.team] })),
    });
  }, [finish, players, scores]);

  const nextTurn = () => {
    const left = cells.flat().filter((c) => c === null).length;
    if (left === 0) return endGame();
    setTurn((t) => otherTeam(t));
    setCurrent(null);
    setCurrentQA(null);
    setShowAnswer(false);
    setLastResult(null);
    setPhase("pick");
  };

  // مؤقت شكلي للإجابة
  useEffect(() => {
    if (phase !== "question") return;
    const t = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  // المقدّم يحكم من جواله
  const { onAction, presenterId, sendPresenter, publish } = ctx;
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.from !== presenterId) return;
      if (a.type === "judge") judge(a.winner);
      if (a.type === "reveal") setShowAnswer(true);
    });
    return () => onAction(null);
  }, [onAction, presenterId, judge]);

  useEffect(() => {
    sendPresenter(phase === "question" && currentQA ? { question: currentQA.question, answer: currentQA.answer } : null);
  }, [sendPresenter, phase, currentQA]);

  useEffect(() => () => sendPresenter(null), [sendPresenter]);

  useEffect(() => {
    if (phase === "loading") return;
    publish({
      kind: "board",
      phase,
      categories: categories.map((c) => ({ name: c.name, emoji: c.emoji })),
      cells,
      turn,
      scores,
      helpers,
      doubleArmed,
      current,
      answer: showAnswer ? (currentQA?.answer ?? null) : null,
      lastResult,
    });
  }, [publish, phase, categories, cells, turn, scores, helpers, doubleArmed, current, showAnswer, currentQA, lastResult]);

  if (error || phase === "loading") {
    return (
      <HostShell title="🎯 لوحة التحدي" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood={error ? "sad" : "think"} className="h-[230px] w-[195px]" />
          <p className="font-display text-3xl">{error ? "ما قدرنا نجيب الأسئلة 😕" : "دلّول يجهّز اللوحة…"}</p>
          {error && (
            <button type="button" onClick={ctx.quit} className="rounded-2xl bg-white px-6 py-3 font-bold">
              رجوع
            </button>
          )}
        </div>
      </HostShell>
    );
  }

  return (
    <HostShell
      title="🎯 لوحة التحدي"
      code={code}
      right={
        <button type="button" onClick={endGame} className="rounded-full bg-white px-4 py-2 text-[15px] underline">
          إنهاء اللعبة
        </button>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ScoreChip label={teamName("a")} score={scores.a} active={turn === "a"} team="a" />
        <span className="rounded-[20px_20px_20px_6px] bg-white px-4 py-2 text-xl font-medium">
          {phase === "pick" ? `دور ${teamName(turn)} يختارون 👀` : phase === "question" ? `${teamName(turn)} يجاوبون أول` : "👏"}
        </span>
        <ScoreChip label={teamName("b")} score={scores.b} active={turn === "b"} team="b" />
      </div>

      {phase === "pick" && (
        <>
          <div className="grid flex-1 grid-cols-6 gap-3">
            {categories.map((c, ci) => (
              <div key={c.id} className="flex flex-col gap-2">
                <span
                  className={`flex min-h-[56px] items-center justify-center rounded-2xl bg-coffee px-2 text-center font-display text-xl text-paper ${ci % 2 ? "rotate-1" : "-rotate-1"}`}
                >
                  {c.emoji} {c.name}
                </span>
                {BOARD_VALUES.map((v, ri) => {
                  const st = cells[ci][ri];
                  const color = ri < 2 ? "bg-saffron text-coffee" : ri < 4 ? "bg-cardamom text-white" : "bg-shemagh text-white";
                  return (
                    <button
                      key={ri}
                      type="button"
                      disabled={st !== null}
                      onClick={() => open(ci, ri)}
                      className={`min-h-[52px] flex-1 rounded-2xl font-display text-3xl ${st === null ? `${color} hover:scale-105` : "bg-sand text-2xl"} transition`}
                    >
                      {st === null ? ar(v) : st === "none" ? "—" : ctx.teams.find((t) => t.id === st)!.emoji}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">وسائل {teamName(turn)}:</span>
            <HelperButton label={doubleArmed ? "✖️٢ مفعّلة على السؤال الجاي" : "✖️٢ دبّلها"} enabled={helpers[turn].double} onClick={() => setDoubleArmed((d) => !d)} active={doubleArmed} />
            <span className="text-sm opacity-70">«دبّلها» تختارونها قبل السؤال: لو جاوبتوا صح، النقاط ضعف.</span>
          </div>
        </>
      )}

      {(phase === "question" || phase === "reveal") && current && (
        <div className="flex flex-1 flex-col gap-5">
          <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-[36px] bg-white px-8 py-8 text-center">
            <div className="flex flex-wrap items-center justify-center gap-3 text-lg font-medium">
              <span className="rounded-full bg-coffee px-4 py-1 text-paper">
                {categories[current.cat].emoji} {categories[current.cat].name}
              </span>
              <span className="rounded-full bg-saffron px-4 py-1 font-display text-2xl">{ar(current.value)}</span>
              {current.doubled && <span className="rounded-full bg-shemagh px-4 py-1 text-white">✖️٢ مدبّلة</span>}
              {current.blocked && <span className="rounded-full bg-coffee px-4 py-1 text-paper">🚫 {teamName(current.blocked)} محظورين</span>}
              {phase === "question" && (
                <span className={`rounded-full px-4 py-1 ${seconds === 0 ? "bg-shemagh text-white" : "bg-sand"}`}>
                  {seconds === 0 ? "⏰ خلص الوقت" : `⏱️ ${ar(seconds)}`}
                </span>
              )}
            </div>
            <h1 className="font-display text-5xl leading-snug md:text-6xl">{current.question}</h1>
            {showAnswer && currentQA && (
              <p className="-rotate-1 rounded-[22px] bg-cardamom px-6 py-3 font-display text-4xl text-white">✅ {currentQA.answer}</p>
            )}
            {phase === "reveal" && lastResult && (
              <p className="flex flex-wrap items-center gap-3 text-2xl font-medium">
                {lastResult.winner === "none" ? "محد جابها 😅" : `${teamName(lastResult.winner)} +${ar(lastResult.points)} 🔥`}
                {currentQA && <ReportButton questionId={currentQA.id} questionText={currentQA.question} page="board" />}
              </p>
            )}
          </div>

          {phase === "question" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">وسائل {teamName(turn)}:</span>
                <HelperButton label="🚫 الحظر" enabled={helpers[turn].block && !current.blocked} onClick={block} />
                <HelperButton label="🔄 تغيير السؤال" enabled={helpers[turn].swap} onClick={swap} />
                {!showAnswer && <HelperButton label="👀 اكشف الجواب" enabled onClick={() => setShowAnswer(true)} />}
              </div>
              <div className="flex flex-wrap gap-2">
                {(["a", "b"] as TeamId[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={current.blocked === t}
                    onClick={() => judge(t)}
                    className={`rounded-[18px] px-5 py-3 font-display text-2xl ${t === "a" ? "bg-saffron" : "bg-mint"} disabled:opacity-40`}
                  >
                    ✅ {teamName(t)}
                  </button>
                ))}
                <button type="button" onClick={() => judge("none")} className="rounded-[18px] bg-white px-5 py-3 font-display text-2xl">
                  ❌ محد جاوب
                </button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={nextTurn}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                {cells.flat().some((c) => c === null) ? `دور ${teamName(otherTeam(turn))} ←` : "النتيجة 🏆"}
              </button>
            </div>
          )}
        </div>
      )}
    </HostShell>
  );
}

function ScoreChip({ label, score, active, team }: { label: string; score: number; active: boolean; team: TeamId }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-[22px] px-5 py-2 ${team === "a" ? "-rotate-1 bg-saffron" : "rotate-1 bg-mint"} ${active ? "ring-4 ring-coffee" : ""}`}
    >
      <span className="font-display text-3xl">{label}</span>
      <span className="font-display text-4xl leading-none">{ar(score)}</span>
    </div>
  );
}

function HelperButton({
  label,
  enabled,
  onClick,
  active = false,
}: {
  label: string;
  enabled: boolean;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      className={`rounded-full px-4 py-2 font-medium ${active ? "bg-shemagh text-white" : "bg-white"} disabled:line-through disabled:opacity-40`}
    >
      {label}
    </button>
  );
}
