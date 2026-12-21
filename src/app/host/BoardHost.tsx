"use client";

import { isPaused } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import Scene from "@/components/Scenes";
import ReportButton from "@/components/ReportButton";
import QuestionImage from "@/components/QuestionImage";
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

type QA = { id: string; question: string; answer: string; image: string | null };
const ROWS = BOARD_VALUES.length;

/** يجيب ٣ أسئلة لكل صعوبة في كل فئة: اثنين للوحة وواحد احتياط لـ«تغيير السؤال» */
async function loadBoard(categories: Category[]) {
  const grid: QA[][] = [];
  const spares: QA[][][] = [];
  await Promise.all(
    categories.map(async (c, ci) => {
      const byDiff = await Promise.all(
        [1, 2, 3].map((d) => fetchQuestions(c.id, 3, d as 1 | 2 | 3)),
      );
      const pool = byDiff.map((list) =>
        list.map((q) => ({ id: q.id, question: q.question, answer: q.answer, image: q.image_url })),
      );
      grid[ci] = BOARD_DIFFICULTY.map(
        (d, row) => pool[d - 1][row % 2] ?? pool[d - 1][0],
      );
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
  // اللي يجاوب سؤال مو دوره ياخذ نص النقاط (من الإعدادات)
  const [HALF_STEAL] = useState(() => opt("board", options, "steal") === 1);
  // الوسائل اللي اختاروها في الإعدادات
  const [enabled] = useState<Helpers>(() => ({
    double: opt("board", options, "double") === 1,
    block: opt("board", options, "block") === 1,
    swap: opt("board", options, "swap") === 1,
  }));
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<BoardState["phase"]>("loading");
  const [cells, setCells] = useState<CellStatus[][]>(() =>
    categories.map(() => Array(ROWS).fill(null)),
  );
  const [turn, setTurn] = useState<TeamId>("a");
  const [scores, setScores] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const [helpers, setHelpers] = useState<Record<TeamId, Helpers>>({
    a: { ...enabled },
    b: { ...enabled },
  });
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
        markSeen(
          b.grid
            .flat()
            .filter(Boolean)
            .map((q) => q.id),
        );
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
    if (doubleArmed)
      setHelpers((h) => ({ ...h, [turn]: { ...h[turn], double: false } }));
    setCurrent({
      cat,
      row,
      value: BOARD_VALUES[row],
      question: qa.question,
      blocked: null,
      doubled: doubleArmed,
    });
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
      if (currentQA)
        recordAnswers([
          { id: currentQA.id, answers: 1, correct: winner === "none" ? 0 : 1 },
        ]);
      const points =
        winner === "none"
          ? 0
          : winner === turn
            ? current.value * (current.doubled ? 2 : 1)
            : HALF_STEAL
              ? current.value / 2
              : current.value;
      if (winner !== "none")
        setScores((s) => ({ ...s, [winner]: s[winner] + points }));
      setCells((c) =>
        c.map((col, ci) =>
          col.map((v, ri) =>
            ci === current.cat && ri === current.row ? winner : v,
          ),
        ),
      );
      setLastResult({ winner, points });
      if (winner === "none") sfx.wrong();
      else sfx.correct();
      setShowAnswer(true);
      setPhase("reveal");
    },
    [phase, current, turn, currentQA, HALF_STEAL],
  );

  /** تراجع عن آخر حكم (لو انضغط بالغلط): النقاط ترجع والسؤال يرجع مفتوح */
  const undo = () => {
    if (phase !== "reveal" || !current || !lastResult) return;
    const { winner, points } = lastResult;
    if (winner !== "none")
      setScores((s) => ({ ...s, [winner]: s[winner] - points }));
    setCells((c) =>
      c.map((col, ci) =>
        col.map((v, ri) =>
          ci === current.cat && ri === current.row ? null : v,
        ),
      ),
    );
    judged.current.delete(`${current.cat}-${current.row}`);
    setLastResult(null);
    setShowAnswer(false);
    setPhase("question");
  };

  const { finish, players } = { finish: ctx.finish, players: ctx.players };
  const endGame = useCallback(() => {
    finish({
      kind: "board",
      teamScores: scores,
      players: players.map((p) => ({
        name: p.name,
        emoji: p.emoji,
        team: p.team,
        score: scores[p.team],
      })),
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
    const t = setInterval(
      () => !isPaused() && setSeconds((s) => Math.max(0, s - 1)),
      1000,
    );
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
    sendPresenter(
      phase === "question" && currentQA
        ? { question: currentQA.question, answer: currentQA.answer }
        : null,
    );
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
  }, [
    publish,
    phase,
    categories,
    cells,
    turn,
    scores,
    helpers,
    doubleArmed,
    current,
    showAnswer,
    currentQA,
    lastResult,
  ]);

  if (error || phase === "loading") {
    return (
      <HostShell title="🎯 لوحة التحدي" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool
            mood={error ? "sad" : "think"}
            className="h-[230px] w-[195px]"
          />
          <p className="font-display text-3xl">
            {error ? "ما قدرنا نجيب الأسئلة 😕" : "دلّول يجهّز اللوحة…"}
          </p>
          {error && (
            <button
              type="button"
              onClick={ctx.quit}
              className="rounded-2xl bg-white px-6 py-3 font-bold"
            >
              رجوع
            </button>
          )}
        </div>
      </HostShell>
    );
  }

  const teamOf = (t: TeamId) => ctx.teams.find((y) => y.id === t)!;
  const left = cells.flat().filter((c) => c === null).length;
  const h = helpers[turn];
  const inQuestion = (phase === "question" || phase === "reveal") && current;
  // السؤال يكبر من مكان الخانة اللي انختارت (العمود الأول يمين)
  const origin = current
    ? `${100 - ((current.cat + 0.5) / categories.length) * 100}% ${((current.row + 0.5) / ROWS) * 100}%`
    : "50% 50%";

  const doubleState: HelperState = !h.double
    ? current?.doubled && phase !== "pick"
      ? "armed"
      : "used"
    : phase === "pick"
      ? doubleArmed
        ? "armed"
        : "ready"
      : "later";
  const blockState: HelperState =
    current?.blocked && phase !== "pick"
      ? "armed"
      : !h.block
        ? "used"
        : phase === "question"
          ? "ready"
          : "later";
  const swapState: HelperState = !h.swap
    ? "used"
    : phase === "question"
      ? "ready"
      : "later";

  return (
    <HostShell title="🎯 لوحة التحدي" code={code} right={<span />} wide>
      <div
        className={`flex flex-col gap-5 lg:flex-row-reverse ${phase === "pick" ? "" : "flex-1"}`}
      >
        {/* اللوحة الجانبية: النتيجة والوسائل */}
        <aside className="flex flex-col gap-4 lg:w-[320px] lg:flex-none">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            {(["a", "b"] as TeamId[]).map((t) => (
              <TeamCard
                key={t}
                team={teamOf(t)}
                id={t}
                score={scores[t]}
                active={turn === t}
                helpers={helpers[t]}
                enabled={enabled}
              />
            ))}
          </div>

          <section className="flex flex-1 flex-col gap-3 rounded-[28px] bg-white p-4">
            {(enabled.double || enabled.block || enabled.swap) && (
              <h2 className="px-1 font-display text-2xl leading-tight">
                وسائل {teamName(turn)}
              </h2>
            )}
            {enabled.double && (
              <HelperCard
                icon="✖️٢"
                title="دبّلها"
                desc="قبل ما تختارون: لو جاوبتوا صح النقاط ضعف"
                state={doubleState}
                toggle
                armedText={
                  phase === "pick"
                    ? "مفعّلة على السؤال الجاي"
                    : "مدبّلة على هالسؤال"
                }
                laterText={
                  phase === "reveal" ? "باقية لكم" : "تنستخدم قبل اختيار السؤال"
                }
                onClick={() =>
                  phase === "pick" && h.double && setDoubleArmed((d) => !d)
                }
              />
            )}
            {enabled.block && (
              <HelperCard
                icon="🚫"
                title="الحظر"
                desc="الفريق الثاني ما يجاوب على هالسؤال"
                state={blockState}
                armedText={
                  current?.blocked ? `${teamName(current.blocked)} محظورين` : ""
                }
                laterText={
                  phase === "reveal" ? "باقية لكم" : "تنستخدم وقت السؤال"
                }
                onClick={block}
              />
            )}
            {enabled.swap && (
              <HelperCard
                icon="🔄"
                title="تغيير السؤال"
                desc="سؤال ثاني بنفس الفئة والنقاط"
                state={swapState}
                armedText=""
                laterText={
                  phase === "reveal" ? "باقية لكم" : "تنستخدم وقت السؤال"
                }
                onClick={swap}
              />
            )}
            <button
              type="button"
              onClick={endGame}
              className="mt-auto flex h-12 items-center justify-center rounded-[16px] border-2 border-[#E8D7BD] text-[16px] font-medium transition hover:bg-paper"
            >
              إنهاء اللعبة
            </button>
          </section>
        </aside>

        {/* اللوحة أو السؤال */}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {phase === "pick" && (
            <div key="board" className="board-back flex flex-1 flex-col gap-4">
              <p className="self-start rounded-[20px_20px_20px_6px] bg-white px-5 py-2.5 text-xl font-medium">
                دور <b>{teamName(turn)}</b> يختارون سؤال 👀
                <span className="ms-3 text-base text-coffee/60">
                  باقي {ar(left)}
                </span>
              </p>
              <div
                className="grid min-h-0 flex-1 gap-3"
                style={{
                  gridTemplateColumns: `repeat(${categories.length}, minmax(0, 1fr))`,
                  gridTemplateRows: "minmax(0, 1fr)",
                }}
              >
                {categories.map((c, ci) => (
                  <div
                    key={c.id}
                    className="grid min-h-0 min-w-0 grid-cols-1 content-start gap-3"
                    style={{
                      gridTemplateRows: `max-content repeat(${ROWS}, minmax(40px, min(150px, calc((100dvh - 310px - clamp(64px, 10dvh, 112px)) / ${ROWS}))))`,
                    }}
                  >
                    <div className="flex flex-col rounded-[18px] bg-coffee">
                      <div className="h-[clamp(64px,10dvh,112px)] w-full flex-none overflow-hidden rounded-t-[18px]">
                        <Scene id={c.id} className="block h-full w-full" />
                      </div>
                      <span className="truncate px-2 py-1.5 text-center font-display text-[17px] xl:text-[19px] leading-tight text-paper">
                        {c.name}
                      </span>
                    </div>
                    {BOARD_VALUES.map((v, ri) => {
                      const st = cells[ci][ri];
                      const color =
                        ri < 2
                          ? "bg-saffron text-coffee shadow-[0_6px_0_var(--color-saffron-dark)]"
                          : ri < 4
                            ? "bg-cardamom text-white shadow-[0_6px_0_#2d7a38]"
                            : "bg-shemagh text-white shadow-[0_6px_0_var(--color-shemagh-dark)]";
                      if (st !== null) {
                        const tm = st === "none" ? null : teamOf(st);
                        return (
                          <div
                            key={ri}
                            aria-label={
                              tm ? `انحسبت لـ${tm.name}` : "محد جاوبها"
                            }
                            className={`grid place-items-center rounded-[16px] border-2 border-dashed text-[clamp(26px,3.4dvh,46px)] ${
                              tm
                                ? st === "a"
                                  ? "border-saffron bg-saffron/15"
                                  : "border-cardamom/50 bg-mint/40"
                                : "border-[#E8D7BD] text-coffee/30"
                            }`}
                          >
                            {tm ? tm.emoji : "—"}
                          </div>
                        );
                      }
                      return (
                        <button
                          key={ri}
                          type="button"
                          onClick={() => open(ci, ri)}
                          className={`rounded-[16px] font-display text-[clamp(26px,3.4dvh,46px)] transition hover:-translate-y-1 active:translate-y-1 active:shadow-none ${color} ${doubleArmed ? "ring-4 ring-shemagh/40" : ""}`}
                        >
                          {ar(v)}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {inQuestion && current && (
            <div
              key="question"
              className="q-grow flex flex-1 flex-col gap-4"
              style={{ transformOrigin: origin }}
            >
              <div className="flex flex-1 flex-col items-center justify-center gap-6 rounded-[36px] bg-white px-8 py-8 text-center">
                <div className="flex flex-wrap items-center justify-center gap-3 text-lg font-medium">
                  <span className="rounded-full bg-coffee px-4 py-1.5 text-paper">
                    {categories[current.cat].emoji}{" "}
                    {categories[current.cat].name}
                  </span>
                  <span className="rounded-full bg-saffron px-4 py-0.5 font-display text-2xl">
                    {ar(current.value)}
                  </span>
                  {current.doubled && (
                    <span className="rounded-full bg-shemagh px-4 py-1.5 text-white">
                      ✖️٢ مدبّلة
                    </span>
                  )}
                  {current.blocked && (
                    <span className="rounded-full bg-rose px-4 py-1.5 text-shemagh-dark">
                      🚫 {teamName(current.blocked)} محظورين
                    </span>
                  )}
                </div>
                <h1 className="max-w-[1100px] font-display text-5xl leading-snug md:text-6xl">
                  {current.question}
                </h1>
                <QuestionImage src={currentQA?.image} className="max-h-[36vh]" />
                {showAnswer && currentQA ? (
                  <p className="pop-in -rotate-1 rounded-[22px] bg-cardamom px-7 py-3 font-display text-4xl text-white">
                    ✅ {currentQA.answer}
                  </p>
                ) : (
                  phase === "question" && (
                    <div className="flex items-center gap-4">
                      <Countdown seconds={seconds} total={ANSWER_SECONDS} />
                      <button
                        type="button"
                        onClick={() => setShowAnswer(true)}
                        className="flex h-12 items-center rounded-[16px] border-2 border-[#E8D7BD] px-5 text-[17px] font-medium transition hover:bg-paper"
                      >
                        👀 اكشف الجواب
                      </button>
                    </div>
                  )
                )}
                {phase === "reveal" && lastResult && (
                  <p className="flex flex-wrap items-center justify-center gap-3 text-2xl font-medium">
                    {lastResult.winner === "none"
                      ? "محد جابها 😅"
                      : `${teamName(lastResult.winner)} +${ar(lastResult.points)} ${lastResult.winner !== turn ? "🦊 سرقوها!" : "🔥"}`}
                    <button type="button" onClick={undo} className={UNDO_BTN}>
                      ↩️ تراجع عن الحكم
                    </button>
                    {currentQA && (
                      <ReportButton
                        questionId={currentQA.id}
                        questionText={currentQA.question}
                        page="board"
                      />
                    )}
                  </p>
                )}
              </div>

              {phase === "question" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(["a", "b"] as TeamId[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={current.blocked === t}
                      onClick={() => judge(t)}
                      className={`${judgeBtn} ${t === "a" ? "bg-saffron shadow-[0_6px_0_var(--color-saffron-dark)]" : "bg-mint shadow-[0_6px_0_#9fcca3]"} disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none`}
                    >
                      ✅ {teamName(t)} جاوبوا
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => judge("none")}
                    className={`${judgeBtn} bg-white shadow-[0_6px_0_#E8D7BD]`}
                  >
                    ❌ محد جاوب
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={nextTurn}
                  className={`${judgeBtn} bg-shemagh text-white shadow-[0_6px_0_var(--color-shemagh-dark)]`}
                >
                  {left > 0
                    ? `رجوع للوحة: دور ${teamName(otherTeam(turn))} ←`
                    : "النتيجة 🏆"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </HostShell>
  );
}

const UNDO_BTN =
  "rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand";

const judgeBtn =
  "flex h-[68px] items-center justify-center gap-2 rounded-[20px] px-5 font-display text-[26px] transition active:translate-y-1 active:shadow-none";

function TeamCard({
  team,
  id,
  score,
  active,
  helpers,
  enabled,
}: {
  team: { name: string; emoji: string };
  id: TeamId;
  score: number;
  active: boolean;
  helpers: Helpers;
  enabled: Helpers;
}) {
  const used = (["double", "block", "swap"] as const)
    .filter((k) => enabled[k])
    .map((k) => ({
      k,
      on: helpers[k],
      icon: k === "double" ? "✖️٢" : k === "block" ? "🚫" : "🔄",
    }));
  return (
    <div
      className={`relative flex flex-col gap-1 rounded-[24px] px-5 py-3 transition ${id === "a" ? "bg-saffron" : "bg-mint"} ${
        active ? "ring-4 ring-coffee" : "opacity-80"
      }`}
    >
      {active && (
        <span className="absolute -top-3 start-4 rounded-full bg-coffee px-3 py-0.5 text-sm font-bold text-paper">
          دورهم
        </span>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-display text-[26px] leading-tight">
          {team.emoji} {team.name}
        </span>
        <span
          key={score}
          className="pop-in font-display text-[40px] leading-none"
        >
          {ar(score)}
        </span>
      </div>
      <div className="flex gap-1.5" aria-label="الوسائل الباقية">
        {used.map((u) => (
          <span
            key={u.k}
            className={`rounded-full bg-white/60 px-2 text-sm ${u.on ? "" : "line-through opacity-35"}`}
          >
            {u.icon}
          </span>
        ))}
      </div>
    </div>
  );
}

type HelperState = "ready" | "armed" | "used" | "later";
type HelperCardProps = {
  icon: string;
  title: string;
  desc: string;
  state: HelperState;
  /** دبّلها تنطفي لو ضغطتها مرة ثانية قبل السؤال */
  toggle?: boolean;
  armedText: string;
  laterText: string;
  onClick: () => void;
};

/** وسيلة مساعدة: نفس الشكل دايم، وحالتها مكتوبة تحت اسمها */
function HelperCard({
  icon,
  title,
  desc,
  state,
  armedText,
  laterText,
  onClick,
}: HelperCardProps) {
  const status =
    state === "ready"
      ? desc
      : state === "armed"
        ? armedText
        : state === "used"
          ? "انستخدمت"
          : laterText;
  return (
    <button
      type="button"
      disabled={
        state === "used" ||
        state === "later" ||
        (state === "armed" && title !== "دبّلها")
      }
      onClick={onClick}
      aria-pressed={state === "armed"}
      className={`flex min-h-[72px] items-center gap-3 rounded-[20px] border-2 px-3 py-2 text-start transition ${
        state === "armed"
          ? "border-shemagh bg-shemagh text-white"
          : state === "ready"
            ? "border-[#E8D7BD] bg-paper hover:-translate-y-0.5 hover:border-coffee"
            : "border-transparent bg-paper/70 text-coffee/60"
      }`}
    >
      <span
        className={`grid h-11 w-11 flex-none place-items-center rounded-[14px] text-xl ${state === "armed" ? "bg-white/20" : "bg-white"} ${
          state === "used" ? "grayscale" : ""
        }`}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-col">
        <span
          className={`text-[19px] font-bold ${state === "used" ? "line-through" : ""}`}
        >
          {title}
        </span>
        <span className="text-[13px] leading-snug opacity-80">{status}</span>
      </span>
    </button>
  );
}

/** عدّاد دائري للوقت */
function Countdown({ seconds, total }: { seconds: number; total: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const done = seconds === 0;
  return (
    <span
      className="relative grid h-14 w-14 place-items-center"
      role="timer"
      aria-label={done ? "خلص الوقت" : `باقي ${seconds} ثانية`}
    >
      <svg
        width="56"
        height="56"
        viewBox="0 0 56 56"
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="var(--color-sand)"
          strokeWidth="6"
        />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={
            done
              ? "var(--color-shemagh)"
              : seconds <= 5
                ? "var(--color-saffron)"
                : "var(--color-cardamom)"
          }
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - seconds / Math.max(1, total))}
          style={{ transition: "stroke-dashoffset 1s linear" }}
        />
      </svg>
      <span className={`font-display text-xl ${done ? "text-shemagh" : ""}`}>
        {done ? "⏰" : ar(seconds)}
      </span>
    </span>
  );
}
