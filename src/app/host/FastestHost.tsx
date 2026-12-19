"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import { type Category, fetchCategories, fetchQuestions, markSeen, shuffledOptions } from "@/lib/questions";
import { type FastestState, type PlayerAction, type TeamId, ar } from "@/lib/room";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const TOTAL = 10;
const DURATION_MS = 20_000;
const REVEAL_MS = 7_000;

export const OPTION_STYLES = [
  { mark: "🐪", cls: "bg-saffron text-coffee" },
  { mark: "🌴", cls: "bg-cardamom text-white" },
  { mark: "☕", cls: "bg-shemagh text-white" },
  { mark: "🌙", cls: "bg-coffee text-paper" },
];

type Item = { id: string; category: string; question: string; options: string[]; correct: number };

async function loadItems(category: Category | null): Promise<Item[]> {
  const cats = await fetchCategories();
  const label = (id: string) => {
    const c = cats.find((x) => x.id === id);
    return c ? `${c.emoji} ${c.name}` : "";
  };
  let qs;
  if (category) {
    qs = await fetchQuestions(category.id, TOTAL);
  } else {
    const order = [...cats].sort(() => Math.random() - 0.5);
    const picks = Array.from({ length: TOTAL }, (_, i) => order[i % order.length]);
    qs = (await Promise.all(picks.map((c) => fetchQuestions(c.id, 1)))).flat();
  }
  return qs.slice(0, TOTAL).map((q) => {
    const options = shuffledOptions(q);
    return { id: q.id, category: label(q.category), question: q.question, options, correct: options.indexOf(q.answer) };
  });
}

export default function FastestHost({ ctx, code, category }: { ctx: HostContext; code: string; category: Category | null }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState(false);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<FastestState["phase"]>("loading");
  const [answeredIds, setAnsweredIds] = useState<string[]>([]);
  const [roundPoints, setRoundPoints] = useState<Record<string, number>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [remaining, setRemaining] = useState(DURATION_MS);
  const startedAt = useRef(0);
  const revealedFor = useRef(-1);
  const answers = useRef(new Map<string, { option: number; at: number }>());
  const playersRef = useRef(ctx.players);
  useEffect(() => {
    playersRef.current = ctx.players;
  }, [ctx.players]);

  // تحميل الأسئلة
  useEffect(() => {
    loadItems(category)
      .then((list) => {
        if (list.length === 0) throw new Error("no questions");
        markSeen(list.map((x) => x.id));
        setItems(list);
        startedAt.current = Date.now();
        setPhase("question");
      })
      .catch(() => setError(true));
  }, [category]);

  const item = items?.[index];

  const reveal = useCallback(() => {
    if (!item || revealedFor.current === index) return;
    revealedFor.current = index;
    const pts: Record<string, number> = {};
    answers.current.forEach((a, id) => {
      if (a.option === item.correct) {
        const ratio = Math.min((a.at - startedAt.current) / DURATION_MS, 1);
        pts[id] = Math.round(1000 - 500 * ratio);
      } else pts[id] = 0;
    });
    setRoundPoints(pts);
    setScores((s) => {
      const next = { ...s };
      for (const [id, p] of Object.entries(pts)) next[id] = (next[id] ?? 0) + p;
      return next;
    });
    setPhase("reveal");
  }, [item, index]);

  const { finish, onAction, publish } = ctx;
  const endNow = useCallback(() => {
    const players = playersRef.current;
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    const list = players
      .map((p) => ({ name: p.name, emoji: p.emoji, team: p.team, score: scores[p.id] ?? 0 }))
      .sort((x, y) => y.score - x.score);
    for (const p of list) teamScores[p.team] += p.score;
    finish({ kind: "fastest", teamScores, players: list });
  }, [scores, finish]);

  const next = useCallback(() => {
    if (!items) return;
    if (index + 1 >= items.length) {
      const players = playersRef.current;
      const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
      const list = players
        .map((p) => ({ name: p.name, emoji: p.emoji, team: p.team, score: scores[p.id] ?? 0 }))
        .sort((x, y) => y.score - x.score);
      for (const p of list) teamScores[p.team] += p.score;
      finish({ kind: "fastest", teamScores, players: list });
      return;
    }
    answers.current = new Map();
    setAnsweredIds([]);
    setRoundPoints({});
    setIndex((i) => i + 1);
    startedAt.current = Date.now();
    setRemaining(DURATION_MS);
    setPhase("question");
  }, [items, index, scores, finish]);

  // المؤقت
  useEffect(() => {
    if (phase !== "question") return;
    const t = setInterval(() => {
      const left = DURATION_MS - (Date.now() - startedAt.current);
      setRemaining(Math.max(0, left));
      if (left <= 0) reveal();
    }, 250);
    return () => clearInterval(t);
  }, [phase, reveal]);

  // الانتقال التلقائي بعد كشف الجواب
  useEffect(() => {
    if (phase !== "reveal") return;
    const t = setTimeout(next, REVEAL_MS);
    return () => clearTimeout(t);
  }, [phase, next]);

  // إجابات الجوالات
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type !== "answer" || phase !== "question" || !item || a.questionId !== item.id) return;
      if (answers.current.has(a.from)) return;
      answers.current.set(a.from, { option: a.option, at: Date.now() });
      const ids = [...answers.current.keys()];
      setAnsweredIds(ids);
      const everyone = playersRef.current.map((p) => p.id);
      if (everyone.length > 0 && everyone.every((id) => answers.current.has(id))) reveal();
    });
    return () => onAction(null);
  }, [onAction, phase, item, reveal]);

  // نرسل الحالة للجوالات
  useEffect(() => {
    if (!item) return;
    publish({
      kind: "fastest",
      phase,
      index,
      total: items!.length,
      questionId: item.id,
      category: item.category,
      question: item.question,
      options: item.options,
      durationMs: DURATION_MS,
      answeredIds,
      correctIndex: phase === "reveal" ? item.correct : null,
      roundPoints: phase === "reveal" ? roundPoints : {},
      scores,
    });
  }, [publish, item, items, phase, index, answeredIds, roundPoints, scores]);

  if (error) {
    return (
      <HostShell title="⚡ الأسرع يكسب" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="sad" className="h-[230px] w-[195px]" />
          <p className="font-display text-3xl">ما قدرنا نجيب الأسئلة 😕</p>
          <button type="button" onClick={ctx.quit} className="rounded-2xl bg-white px-6 py-3 font-bold">
            رجوع
          </button>
        </div>
      </HostShell>
    );
  }

  if (!item) {
    return (
      <HostShell title="⚡ الأسرع يكسب" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="think" className="h-[230px] w-[195px]" />
          <p className="font-display text-3xl">دلّول يجهّز الأسئلة…</p>
        </div>
      </HostShell>
    );
  }

  const players = ctx.players;
  const teamTotal = (t: TeamId) => players.filter((p) => p.team === t).reduce((s, p) => s + (scores[p.id] ?? 0), 0);
  const leaderboard = players
    .map((p) => ({ ...p, total: scores[p.id] ?? 0, round: roundPoints[p.id] }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);
  const secs = Math.ceil(remaining / 1000);

  return (
    <HostShell
      title="⚡ الأسرع يكسب"
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            {item.category} · سؤال {ar(index + 1)} من {ar(items!.length)}
          </span>
          <button type="button" onClick={endNow} className="rounded-full bg-white px-4 py-2 text-[15px] underline">
            إنهاء
          </button>
        </span>
      }
    >
      <div className="flex items-center justify-center gap-6">
        {phase === "question" ? (
          <span
            className={`flex items-center gap-2 rounded-[20px] px-5 py-2 text-white ${secs <= 5 ? "bg-shemagh" : "bg-coffee"} rotate-2`}
          >
            <span className="text-3xl">⏱️</span>
            <span className="font-display text-5xl leading-none">{ar(secs)}</span>
          </span>
        ) : (
          <Dallool mood="wow" className="h-[96px] w-[82px]" />
        )}
        <h1 className="font-display text-5xl leading-snug md:text-[64px]">{item.question}</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {item.options.map((o, i) => {
          const st = OPTION_STYLES[i];
          const isCorrect = phase === "reveal" && i === item.correct;
          const faded = phase === "reveal" && !isCorrect;
          return (
            <div
              key={o}
              className={`flex min-h-[92px] items-center gap-4 rounded-[26px] px-7 ${st.cls} ${faded ? "opacity-30" : ""} ${isCorrect ? "scale-[1.03] ring-8 ring-coffee/30" : ""} transition`}
            >
              <span className="text-5xl">{st.mark}</span>
              <span className="font-display text-4xl">{o}</span>
              {isCorrect && <span className="ms-auto text-4xl">✅</span>}
            </div>
          );
        })}
      </div>

      {phase === "question" ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-3xl">
            <span className="text-lg font-medium">جاوبوا:</span>
            {players.map((p) => (
              <span key={p.id} className={answeredIds.includes(p.id) ? "" : "opacity-25 grayscale"} title={p.name}>
                {p.emoji}
              </span>
            ))}
          </div>
          <div className="flex gap-3 font-display text-2xl">
            {ctx.teams.map((t) => (
              <span key={t.id} className={`rounded-2xl px-4 py-2 ${t.id === "a" ? "bg-saffron" : "bg-mint"}`}>
                {t.emoji} {ar(teamTotal(t.id))}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-auto flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {leaderboard.map((p, i) => (
              <span key={p.id} className={`rounded-2xl px-4 py-2 text-xl ${i === 0 ? "bg-saffron" : "bg-white"}`}>
                {p.emoji} {p.name} · <b>{ar(p.total)}</b>
                {p.round ? <span className="text-cardamom"> +{ar(p.round)}</span> : null}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={next}
            className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
          >
            {index + 1 >= items!.length ? "النتيجة 🏆" : "التالي ←"}
          </button>
        </div>
      )}
    </HostShell>
  );
}
