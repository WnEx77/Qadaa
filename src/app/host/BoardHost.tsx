"use client";

import { confirmEnd } from "@/components/Dialogs";
import { isPaused } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import Scene from "@/components/Scenes";
import ReportButton from "@/components/ReportButton";
import QuestionImage from "@/components/QuestionImage";
import { type Category, fetchQuestions, markSeen } from "@/lib/questions";
import { yearRange } from "@/lib/answer-match";
import {
  BOARD_DIFFICULTY,
  BOARD_VALUES,
  type BoardState,
  type CellStatus,
  type HelperId,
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
import { HELPERS, helperOf } from "@/lib/board-helpers";

type QA = { id: string; question: string; answer: string; image: string | null };
/** للمقدم: لو الجواب سنة نقبل سنة قبل أو بعد */
const withRange = (q: QA) => {
  const r = yearRange(q.answer, q.question);
  return r ? `${q.answer} (ينقبل ${r})` : q.answer;
};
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
  // كم وسيلة يختار كل فريق قبل اللعب (من الإعدادات)
  const [PICKS] = useState(() => opt("board", options, "helpers"));
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<BoardState["phase"]>("loading");
  const [cells, setCells] = useState<CellStatus[][]>(() =>
    categories.map(() => Array(ROWS).fill(null)),
  );
  const [turn, setTurn] = useState<TeamId>("a");
  const [scores, setScores] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const [helpers, setHelpers] = useState<Record<TeamId, Helpers>>({ a: {}, b: {} });
  /** وسائل «قبل السؤال» اللي فعّلها الفريق اللي دوره على السؤال الجاي */
  const [armed, setArmed] = useState<HelperId[]>([]);
  /** وسيلة وحدة بس بكل سؤال: هذي اللي انستخدمت على السؤال الحالي */
  const [qHelper, setQHelper] = useState<HelperId | null>(null);
  const [callLeft, setCallLeft] = useState(0);
  const [current, setCurrent] = useState<BoardState["current"]>(null);
  const [currentQA, setCurrentQA] = useState<QA | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [lastResult, setLastResult] = useState<BoardState["lastResult"]>(null);
  const [seconds, setSeconds] = useState(ANSWER_SECONDS);
  const grid = useRef<QA[][]>([]);
  const spares = useRef<QA[][][]>([]);
  const judged = useRef(new Set<string>());

  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    loadBoard(categories)
      .then((b) => {
        grid.current = b.grid;
        spares.current = b.spares;
        // السؤال ينحسب «انلعب» بس لما ينفتح (تحت في open)، مو كل اللوحة
        setPhase(PICKS > 0 ? "choose" : "pick");
      })
      .catch(() => setError(true));
  }, [categories, PICKS]);

  const teamName = (t: TeamId) => {
    const x = ctx.teams.find((y) => y.id === t)!;
    return `${x.emoji} ${x.name}`;
  };

  const open = (cat: number, row: number) => {
    if (phase !== "pick" || cells[cat][row] !== null) return;
    const qa = grid.current[cat]?.[row];
    if (!qa) return;
    if (armed.length)
      setHelpers((h) => ({ ...h, [turn]: { ...h[turn], ...Object.fromEntries(armed.map((k) => [k, false])) } }));
    setCurrent({
      cat,
      row,
      value: BOARD_VALUES[row],
      question: qa.question,
      // الدرع: الفريق الثاني ما يقدر يسرق
      blocked: armed.includes("shield") ? otherTeam(turn) : null,
      doubled: armed.includes("double"),
      allin: armed.includes("allin"),
      shield: armed.includes("shield"),
    });
    markSeen([qa.id]);
    setCurrentQA(qa);
    setQHelper(armed[0] ?? null);
    setArmed([]);
    setCallLeft(0);
    setShowAnswer(false);
    setSeconds(ANSWER_SECONDS);
    setPhase("question");
  };

  /** وسيلة «قبل السؤال»: تنفعّل وتنطفي، ووحدة بس بكل سؤال */
  const toggleArmed = (k: HelperId) => {
    if (phase !== "pick" || !helpers[turn][k]) return;
    setArmed((a) => (a.includes(k) ? [] : [k]));
  };

  /** وسيلة «وقت السؤال» */
  const activate = (k: HelperId) => {
    // بعد ما ينكشف الجواب الوسيلة ما لها فايدة
    if (phase !== "question" || !current || !helpers[turn][k] || qHelper || showAnswer) return;
    if (k === "swap") return swap();
    setQHelper(k);
    setHelpers((h) => ({ ...h, [turn]: { ...h[turn], [k]: false } }));
    sfx.pop();
    if (k === "block") setCurrent({ ...current, blocked: otherTeam(turn) });
    if (k === "pit") setCurrent({ ...current, pit: true });
    if (k === "two") setCurrent({ ...current, two: true });
    if (k === "time") setSeconds((s) => s + 30);
    if (k === "call") {
      setCurrent({ ...current, call: true });
      setCallLeft(30);
      setSeconds((s) => Math.max(s, 30));
    }
  };

  const swap = () => {
    if (!current || !helpers[turn].swap || (qHelper && qHelper !== "swap")) return;
    const d = BOARD_DIFFICULTY[current.row] - 1;
    const pool = spares.current[current.cat]?.[d] ?? [];
    const fresh = pool.shift();
    if (!fresh) return;
    setQHelper("swap");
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
      const other = otherTeam(turn);
      const deltas: Record<TeamId, number> = { a: 0, b: 0 };
      let points = 0;
      if (winner === turn) {
        points = current.value * (current.allin ? 3 : current.doubled ? 2 : 1);
        deltas[turn] += points;
        // الحفرة: نفس النقاط تنخصم من الفريق الثاني
        if (current.pit) deltas[other] -= points;
      } else {
        if (winner === other) {
          points = HALF_STEAL ? current.value / 2 : current.value;
          deltas[other] += points;
        }
        // كل شي أو لا شي: ما جابوها، تنخصم منهم
        if (current.allin) deltas[turn] -= current.value;
      }
      setScores((s) => ({ a: s.a + deltas.a, b: s.b + deltas.b }));
      setCells((c) =>
        c.map((col, ci) =>
          col.map((v, ri) =>
            ci === current.cat && ri === current.row ? winner : v,
          ),
        ),
      );
      setLastResult({ winner, points, deltas });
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
    const { winner, points, deltas } = lastResult;
    if (deltas) setScores((s) => ({ a: s.a - deltas.a, b: s.b - deltas.b }));
    else if (winner !== "none") setScores((s) => ({ ...s, [winner]: s[winner] - points }));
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
    setCallLeft(0);
    setPhase("pick");
  };

  /** تعديل يدوي للنقاط (لو انحسبت لفريق غلط) */
  const adjust = (t: TeamId, d: number) => {
    sfx.pop();
    setScores((s) => ({ ...s, [t]: s[t] + d }));
  };

  /** اختيار الوسائل قبل اللعب */
  const [choice, setChoice] = useState<Record<TeamId, HelperId[]>>({ a: [], b: [] });
  const pickHelper = (t: TeamId, k: HelperId) =>
    setChoice((c) => {
      const has = c[t].includes(k);
      if (!has && c[t].length >= PICKS) return c;
      return { ...c, [t]: has ? c[t].filter((x) => x !== k) : [...c[t], k] };
    });
  const randomPick = (t: TeamId) =>
    setChoice((c) => ({ ...c, [t]: [...HELPERS].sort(() => Math.random() - 0.5).slice(0, PICKS).map((h) => h.id) }));
  const startBoard = () => {
    setHelpers({
      a: Object.fromEntries(choice.a.map((k) => [k, true])),
      b: Object.fromEntries(choice.b.map((k) => [k, true])),
    });
    sfx.whoosh();
    setPhase("pick");
  };

  // مؤقت شكلي للإجابة، ومؤقت «اتصال بصديق»
  useEffect(() => {
    if (phase !== "question") return;
    const t = setInterval(() => {
      if (isPaused()) return;
      setSeconds((s) => Math.max(0, s - 1));
      setCallLeft((s) => Math.max(0, s - 1));
    }, 1000);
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
        ? { question: currentQA.question, answer: withRange(currentQA) }
        : null,
    );
  }, [sendPresenter, phase, currentQA]);

  useEffect(() => () => sendPresenter(null), [sendPresenter]);

  // يتغير مرة وحدة بس، عشان ما ننشر كل ثانية
  const timeUp = phase === "question" && seconds === 0;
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
      doubleArmed: armed.includes("double"),
      current,
      answer: showAnswer ? (currentQA?.answer ?? null) : null,
      lastResult,
      timeUp,
    });
  }, [
    publish,
    timeUp,
    phase,
    categories,
    cells,
    turn,
    scores,
    helpers,
    armed,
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

  /** حالة كل وسيلة للفريق اللي دوره */
  const stateOf = (k: HelperId): HelperState => {
    const def = helperOf(k);
    const onNow =
      (k === "double" && current?.doubled) ||
      (k === "allin" && current?.allin) ||
      (k === "shield" && current?.shield) ||
      (k === "pit" && current?.pit) ||
      (k === "two" && current?.two) ||
      (k === "call" && current?.call) ||
      (k === "block" && current?.blocked && !current?.shield);
    if (phase === "pick" && armed.includes(k)) return "armed";
    if (phase !== "pick" && onNow && !h[k]) return "armed";
    if (!h[k]) return "used";
    if (phase === "pick" && armed.length) return "one";
    if (phase === "question" && qHelper) return "one";
    if (phase === "question" && showAnswer && def.when !== "before") return "later";
    if (def.when === "before") return phase === "pick" ? "ready" : "later";
    return phase === "question" ? "ready" : "later";
  };
  const mine = HELPERS.filter((x) => h[x.id] !== undefined);

  return (
    <HostShell title="🎯 لوحة التحدي" code={code} right={<span />} wide>
      <div
        className={`flex flex-col gap-5 lg:flex-row-reverse ${phase === "pick" ? "" : "flex-1"}`}
      >
        {/* اللوحة الجانبية: النتيجة والوسائل */}
        <aside className={`flex flex-col gap-4 lg:w-[320px] lg:flex-none ${phase === "choose" ? "hidden" : ""}`}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            {(["a", "b"] as TeamId[]).map((t) => (
              <TeamCard
                key={t}
                team={teamOf(t)}
                id={t}
                score={scores[t]}
                active={turn === t}
                helpers={helpers[t]}
                onAdjust={(d) => adjust(t, d)}
              />
            ))}
          </div>

          <section className={`flex flex-col gap-3 rounded-[28px] p-4 ${mine.length > 0 ? "flex-1 bg-white" : ""}`}>
            {mine.length > 0 && <h2 className="px-1 font-display text-2xl leading-tight">وسائل {teamName(turn)}</h2>}
            {phase !== "choose" &&
              mine.map((x) => {
                const st = stateOf(x.id);
                return (
                  <HelperCard
                    key={x.id}
                    icon={x.icon}
                    title={x.title}
                    desc={x.desc}
                    state={st}
                    toggle={x.when === "before"}
                    armedText={x.when === "before" ? (phase === "pick" ? "مفعّلة على السؤال الجاي" : "مفعّلة على هالسؤال") : x.id === "call" && callLeft > 0 ? `باقي ${ar(callLeft)} ثانية` : "مفعّلة على هالسؤال"}
                    laterText={phase === "reveal" || showAnswer ? "باقية لكم" : x.when === "before" ? "تنستخدم قبل اختيار السؤال" : "تنستخدم وقت السؤال"}
                    onClick={() => (x.when === "before" ? toggleArmed(x.id) : activate(x.id))}
                  />
                );
              })}
            <button
              type="button"
              onClick={() => confirmEnd(endGame)()}
              className="mt-auto flex h-12 items-center justify-center rounded-[16px] border-2 border-[#E8D7BD] text-[16px] font-medium transition hover:bg-paper"
            >
              ننهيها ⏹️
            </button>
          </section>
        </aside>

        {/* اللوحة أو السؤال */}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {phase === "choose" && (
            <div className="anim-in flex flex-1 flex-col gap-4">
              <p className="self-start rounded-[20px_20px_20px_6px] bg-white px-5 py-2.5 text-xl font-medium">
                كل فريق يختار {ar(PICKS)} وسائل، وكل وسيلة تنستخدم مرة وحدة 🧰
              </p>
              <div className="grid flex-1 gap-4 md:grid-cols-2">
                {(["a", "b"] as TeamId[]).map((t) => (
                  <section key={t} className={`flex flex-col gap-3 rounded-[28px] p-4 ${t === "a" ? "bg-saffron/40" : "bg-mint/60"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-3xl">{teamName(t)}</h2>
                      <span className="flex items-center gap-2">
                        <span className="rounded-full bg-white px-3 py-1 font-display text-xl">
                          {ar(choice[t].length)} من {ar(PICKS)}
                        </span>
                        <button type="button" onClick={() => randomPick(t)} className="rounded-full bg-white px-3 py-1.5 text-[15px] font-medium">
                          🎲 عشوائي
                        </button>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 2xl:grid-cols-2">
                      {HELPERS.map((x) => {
                        const on = choice[t].includes(x.id);
                        const full = !on && choice[t].length >= PICKS;
                        return (
                          <button
                            key={x.id}
                            type="button"
                            aria-pressed={on}
                            disabled={full}
                            onClick={() => pickHelper(t, x.id)}
                            className={`flex items-center gap-3 rounded-[18px] border-2 px-3 py-2 text-start transition ${
                              on ? "border-coffee bg-coffee text-paper" : "border-transparent bg-white hover:border-coffee/40"
                            } disabled:opacity-40`}
                          >
                            <span className="grid h-10 w-10 flex-none place-items-center rounded-[12px] bg-paper text-xl">{x.icon}</span>
                            <span className="flex min-w-0 flex-col">
                              <span className="text-lg font-bold">{x.title}</span>
                              <span className="text-[13px] leading-snug opacity-80">{x.desc}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
              <button
                type="button"
                disabled={choice.a.length !== PICKS || choice.b.length !== PICKS}
                onClick={startBoard}
                className={`${judgeBtn} bg-shemagh text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-40`}
              >
                {choice.a.length === PICKS && choice.b.length === PICKS ? "يلا نبدأ 🎯" : `كل فريق يختار ${ar(PICKS)}`}
              </button>
            </div>
          )}

          {phase === "pick" && (
            <div key="board" className="board-back flex flex-1 flex-col gap-4">
              <p className="self-start rounded-[20px_20px_20px_6px] bg-white px-5 py-2.5 text-xl font-medium">
                دور <b>{teamName(turn)}</b> يختارون سؤال 👀
                <span className="ms-3 text-base text-coffee/60">
                  {left === 1 ? "باقي سؤال واحد" : left === 2 ? "باقي سؤالين" : `باقي ${ar(left)} ${left <= 10 ? "أسئلة" : "سؤال"}`}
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
                      <span className="line-clamp-2 flex min-h-[2.6em] items-center justify-center px-2 py-1.5 text-center font-display text-[17px] xl:text-[19px] leading-tight text-paper">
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
                          className={`rounded-[16px] font-display text-[clamp(26px,3.4dvh,46px)] transition hover:-translate-y-1 active:translate-y-1 active:shadow-none ${color} ${armed.length ? "ring-4 ring-shemagh/40" : ""}`}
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
                  {current.allin && <span className="rounded-full bg-shemagh px-4 py-1.5 text-white">🎯 كل شي أو لا شي (×٣)</span>}
                  {current.blocked && (
                    <span className="rounded-full bg-rose px-4 py-1.5 text-shemagh-dark">
                      {current.shield ? `🛡️ ${teamName(current.blocked)} ما يقدرون يسرقون` : `🚫 ${teamName(current.blocked)} محظورين`}
                    </span>
                  )}
                  {current.pit && <span className="rounded-full bg-coffee px-4 py-1.5 text-paper">🕳️ الحفرة</span>}
                  {current.two && <span className="rounded-full bg-mint px-4 py-1.5">✌️ يقدرون يقولون جوابين</span>}
                  {current.call && phase === "question" && (
                    <span className={`rounded-full px-4 py-1.5 ${callLeft > 0 ? "bg-saffron" : "bg-sand"}`}>
                      📞 اتصال بصديق {callLeft > 0 ? `– باقي ${ar(callLeft)}` : "– خلص"}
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
                    {yearRange(currentQA.answer, currentQA.question) && (
                      <span className="mr-3 text-2xl opacity-80">(ينقبل {yearRange(currentQA.answer, currentQA.question)})</span>
                    )}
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
                    {lastResult.deltas &&
                      (["a", "b"] as TeamId[])
                        .filter((t) => lastResult.deltas![t] < 0)
                        .map((t) => (
                          <span key={t} className="rounded-full bg-rose px-3 py-1 text-xl" dir="rtl">
                            {teamName(t)} <span dir="ltr">−{ar(-lastResult.deltas![t])}</span> {current.pit && t !== turn ? "🕳️" : "🎯"}
                          </span>
                        ))}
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
  onAdjust,
}: {
  team: { name: string; emoji: string };
  id: TeamId;
  score: number;
  active: boolean;
  helpers: Helpers;
  onAdjust: (d: number) => void;
}) {
  const mine = HELPERS.filter((x) => helpers[x.id] !== undefined);
  const [fixing, setFixing] = useState(false);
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
        <CountUp value={score} className="font-display text-[56px] leading-none" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" aria-label="الوسائل الباقية">
          {mine.map((x) => (
            <span key={x.id} title={x.title} className={`rounded-full bg-white/60 px-2 text-sm ${helpers[x.id] ? "" : "line-through opacity-35"}`}>
              {x.icon}
            </span>
          ))}
        </div>
        {/* تعديل يدوي لو انحسبت لفريق غلط: مخفي ورا ⋯ عشان ما يزحم الشاشة */}
        <div className="flex flex-none items-center gap-1">
          {fixing && (
            <>
              <button
                type="button"
                onClick={() => onAdjust(-100)}
                aria-label={`نقص ١٠٠ من ${team.name}`}
                className="pop-in rounded-full bg-white/70 px-2.5 py-0.5 text-[15px] font-bold transition hover:bg-white"
              >
                −١٠٠
              </button>
              <button
                type="button"
                onClick={() => onAdjust(100)}
                aria-label={`زد ١٠٠ لـ${team.name}`}
                className="pop-in rounded-full bg-white/70 px-2.5 py-0.5 text-[15px] font-bold transition hover:bg-white"
              >
                +١٠٠
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setFixing((v) => !v)}
            aria-label={fixing ? "خلاص" : `تعديل نقاط ${team.name}`}
            title="تعديل النقاط"
            className="rounded-full bg-white/50 px-2.5 py-0.5 text-[15px] font-bold transition hover:bg-white"
          >
            {fixing ? "✓" : "⋯"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** one: الفريق استخدم وسيلة ثانية على هالسؤال (وحدة بس بكل سؤال) */
type HelperState = "ready" | "armed" | "used" | "later" | "one";
type HelperCardProps = {
  icon: string;
  title: string;
  desc: string;
  state: HelperState;
  /** وسائل «قبل السؤال» تنطفي لو ضغطتها مرة ثانية */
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
  toggle,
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
          : state === "one"
            ? "وسيلة وحدة بس بكل سؤال"
            : laterText;
  return (
    <button
      type="button"
      disabled={state === "used" || state === "later" || state === "one" || (state === "armed" && !toggle)}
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

/** رقم يعدّ لين يوصل للقيمة الجديدة (نقاط الفريق) */
function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    const dur = reduce ? 0 : 700;
    let raf = 0;
    const step = (t: number) => {
      const k = dur ? Math.min((t - t0) / dur, 1) : 1;
      const eased = 1 - (1 - k) ** 3;
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value]);
  return (
    <span className={`${className ?? ""} ${shown !== value ? "scale-110" : ""} inline-block transition-transform`} dir="ltr">
      {ar(shown)}
    </span>
  );
}
