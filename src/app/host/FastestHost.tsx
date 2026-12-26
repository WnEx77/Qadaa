"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow, usePaused } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import ReportButton from "@/components/ReportButton";
import QuestionImage from "@/components/QuestionImage";
import { type Category, fetchCategories, fetchQuestions, markSeen, shuffledOptions } from "@/lib/questions";
import { type FastestState, type PlayerAction, type TeamId, ar } from "@/lib/room";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";
import { recordAnswers } from "@/lib/stats";

const READ_MS = 3_000;
const REVEAL_MS = 4_000;
const COUNTDOWN = 3;

export const OPTION_STYLES = [
  { mark: "🐪", cls: "bg-saffron text-coffee" },
  { mark: "🌴", cls: "bg-cardamom text-white" },
  { mark: "☕", cls: "bg-shemagh text-white" },
  { mark: "🌙", cls: "bg-coffee text-paper" },
];

type Item = { id: string; category: string; question: string; image: string | null; options: string[]; correct: number };

async function loadItems(category: Category | null, TOTAL: number): Promise<Item[]> {
  const cats = await fetchCategories();
  const label = (id: string) => {
    const c = cats.find((x) => x.id === id);
    return c ? `${c.emoji} ${c.name}` : "";
  };
  let qs;
  if (category) {
    qs = await fetchQuestions(category.id, TOTAL);
  } else {
    // كل فئة نطلب منها عددها مرة وحدة، عشان ما يتكرر نفس السؤال لو الأسئلة كثيرة
    const order = [...cats].sort(() => Math.random() - 0.5);
    const per = new Map<string, number>();
    for (let i = 0; i < TOTAL; i++) {
      const id = order[i % order.length].id;
      per.set(id, (per.get(id) ?? 0) + 1);
    }
    const lists = await Promise.all([...per].map(([id, n]) => fetchQuestions(id, n)));
    // نخلطها بالتناوب بين الفئات بدل ما تجي أسئلة الفئة ورا بعض
    qs = [];
    for (let i = 0; qs.length < TOTAL && lists.some((l) => l.length > i); i++) {
      for (const l of lists) if (l[i]) qs.push(l[i]);
    }
  }
  return qs.slice(0, TOTAL).map((q) => {
    const options = shuffledOptions(q);
    return { id: q.id, category: label(q.category), question: q.question, image: q.image_url, options, correct: options.indexOf(q.answer) };
  });
}

export default function FastestHost({
  ctx,
  code,
  category,
  options,
}: {
  ctx: HostContext;
  code: string;
  category: Category | null;
  options?: GameOptions;
}) {
  const [{ total, DURATION_MS }] = useState(() => ({
    total: opt("fastest", options, "count"),
    DURATION_MS: opt("fastest", options, "seconds") * 1000,
  }));
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState(false);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<FastestState["phase"]>("loading");
  const [answeredIds, setAnsweredIds] = useState<string[]>([]);
  const [roundPoints, setRoundPoints] = useState<Record<string, number>>({});
  // مين اختار وش (يبان تحت كل خيار وقت الكشف)
  const [picks, setPicks] = useState<Record<number, string[]>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [remaining, setRemaining] = useState(DURATION_MS);
  const [count, setCount] = useState(COUNTDOWN);
  const startedAt = useRef(0);
  const revealedFor = useRef(-1);
  const answers = useRef(new Map<string, { option: number; at: number }>());
  const playersRef = useRef(ctx.players);
  useEffect(() => {
    playersRef.current = ctx.players;
  }, [ctx.players]);

  // تحميل الأسئلة
  useEffect(() => {
    loadItems(category, total)
      .then((list) => {
        if (list.length === 0) throw new Error("no questions");
        markSeen(list.map((x) => x.id));
        setItems(list);
        setPhase("read");
      })
      .catch(() => setError(true));
  }, [category, total]);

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
    const byOption: Record<number, string[]> = {};
    answers.current.forEach((a, id) => {
      const p = playersRef.current.find((x) => x.id === id);
      (byOption[a.option] ??= []).push(p?.emoji ?? "🙂");
    });
    setPicks(byOption);
    // للوحة الإدارة: اللي ما جاوب ينحسب غلط
    const seen = Math.max(answers.current.size, playersRef.current.length);
    recordAnswers([{ id: item.id, answers: seen, correct: Object.values(pts).filter((p) => p > 0).length }]);
    setScores((s) => {
      const next = { ...s };
      for (const [id, p] of Object.entries(pts)) next[id] = (next[id] ?? 0) + p;
      return next;
    });
    setPhase("reveal");
  }, [item, index, DURATION_MS]);

  const { finish, onAction, publish } = ctx;
  const endNow = useCallback(() => {
    const players = playersRef.current;
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    const list = players
      .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team, score: scores[p.id] ?? 0 }))
      .sort((x, y) => y.score - x.score);
    for (const p of list) teamScores[p.team] += p.score;
    finish({ kind: "fastest", teamScores, players: list, solo: true });
  }, [scores, finish]);

  const next = useCallback(() => {
    if (!items) return;
    if (index + 1 >= items.length) {
      const players = playersRef.current;
      const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
      const list = players
        .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team, score: scores[p.id] ?? 0 }))
        .sort((x, y) => y.score - x.score);
      for (const p of list) teamScores[p.team] += p.score;
      finish({ kind: "fastest", teamScores, players: list, solo: true });
      return;
    }
    answers.current = new Map();
    setAnsweredIds([]);
    setRoundPoints({});
    setIndex((i) => i + 1);
    setRemaining(DURATION_MS);
    setPhase("read");
  }, [items, index, scores, finish, DURATION_MS]);

  // المؤقت
  useEffect(() => {
    if (phase !== "question") return;
    const t = setInterval(() => {
      const left = DURATION_MS - (gameNow() - startedAt.current);
      setRemaining(Math.max(0, left));
      if (left <= 0) reveal();
    }, 250);
    return () => clearInterval(t);
  }, [phase, reveal, DURATION_MS]);

  // أصوات: الخيارات طلعت، كشف الجواب، وتكّات العد التنازلي
  useEffect(() => {
    if (phase === "question") sfx.pop();
    if (phase === "reveal") sfx.correct();
  }, [phase, index]);
  useEffect(() => {
    if (phase === "countdown") sfx.tick();
  }, [phase, count]);

  // السؤال لحاله ٣ ثواني، بعدين تطلع الخيارات بالشاشة والجوالات مع بعض
  const paused = usePaused();
  useEffect(() => {
    if (phase !== "read" || paused) return;
    const t = setTimeout(() => {
      startedAt.current = gameNow();
      setRemaining(DURATION_MS);
      setPhase("question");
    }, READ_MS);
    return () => clearTimeout(t);
  }, [phase, index, DURATION_MS, paused]);

  // بعد كشف الجواب: عدّ تنازلي ٣ ثواني ثم السؤال اللي بعده
  const isLast = !!items && index + 1 >= items.length;
  useEffect(() => {
    if (phase !== "reveal" || paused) return;
    const t = setTimeout(() => {
      if (isLast) next();
      else {
        setCount(COUNTDOWN);
        setPhase("countdown");
      }
    }, REVEAL_MS);
    return () => clearTimeout(t);
  }, [phase, next, isLast, paused]);

  useEffect(() => {
    if (phase !== "countdown" || paused) return;
    const t = setTimeout(() => (count > 1 ? setCount(count - 1) : next()), 1000);
    return () => clearTimeout(t);
  }, [phase, count, next, paused]);

  // إجابات الجوالات
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type !== "answer" || phase !== "question" || !item || a.questionId !== item.id) return;
      if (answers.current.has(a.from)) return;
      answers.current.set(a.from, { option: a.option, at: gameNow() });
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
      countdown: count,
      index,
      total: items!.length,
      questionId: item.id,
      category: item.category,
      question: item.question,
      options: phase === "read" ? [] : item.options,
      durationMs: DURATION_MS,
      answeredIds,
      correctIndex: phase === "reveal" ? item.correct : null,
      roundPoints: phase === "reveal" ? roundPoints : {},
      scores,
    });
  }, [publish, item, items, phase, count, index, answeredIds, roundPoints, scores, DURATION_MS]);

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
  const leaderboard = players
    .map((p) => ({ ...p, total: scores[p.id] ?? 0, round: roundPoints[p.id] }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);
  const secs = Math.ceil(remaining / 1000);
  const showOptions = phase === "question" || phase === "reveal";

  return (
    <HostShell
      title="⚡ الأسرع يكسب"
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            {item.category} – سؤال {ar(index + 1)} من {ar(items!.length)}
          </span>
          <button type="button" onClick={() => confirmEnd(endNow)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
            ننهيها ⏹️
          </button>
        </span>
      }
    >
      {phase === "countdown" ? (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6">
          <span className="text-3xl">السؤال الجاي بعد</span>
          <span key={count} className="count-pop font-display text-[180px] leading-none text-shemagh">
            {ar(count)}
          </span>
          <div className="flex flex-wrap justify-center gap-2">
            {leaderboard.map((p, i) => (
              <span key={p.id} className={`rounded-2xl px-4 py-2 text-xl ${i === 0 ? "bg-saffron" : "bg-white"}`}>
                {["🥇", "🥈", "🥉"][i] ?? ""} {p.emoji} {p.name} – <b>{ar(p.total)}</b>
              </span>
            ))}
          </div>
          {/* الكشف قصير: نخلي البلاغ عن السؤال اللي فات هنا بعد */}
          {item && <ReportButton questionId={item.id} questionText={item.question} page="fastest" />}
        </div>
      ) : (
        <>
          <div key={`q${index}`} className="anim-in flex items-center justify-center gap-6">
            {phase === "question" ? (
              <span
                className={`flex items-center gap-2 rounded-[20px] px-5 py-2 text-white ${secs <= 5 ? "bg-shemagh" : "bg-coffee"} rotate-2`}
              >
                <span className="text-3xl">⏱️</span>
                <span className="font-display text-5xl leading-none">{ar(secs)}</span>
              </span>
            ) : phase === "read" ? (
              <Dallool mood="think" className="h-[96px] w-[82px]" />
            ) : (
              <Dallool mood="wow" className="h-[96px] w-[82px]" />
            )}
            <h1 className={`font-display leading-snug ${phase === "read" ? "text-6xl md:text-[80px]" : "text-5xl md:text-[64px]"}`}>
              {item.question}
            </h1>
          </div>

          {item.image && (
            <div className="flex justify-center">
              <QuestionImage src={item.image} className={phase === "read" ? "max-h-[40vh]" : "max-h-[26vh]"} />
            </div>
          )}

          {phase === "read" && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4">
              <span className="text-2xl">اقرأوا السؤال… الخيارات جاية 👀</span>
              <div className="h-4 w-[420px] max-w-full overflow-hidden rounded-full bg-coffee/10">
                <div key={`bar${index}`} className="read-bar h-full rounded-full bg-saffron" />
              </div>
            </div>
          )}

          {showOptions && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {item.options.map((o, i) => {
                const st = OPTION_STYLES[i];
                const isCorrect = phase === "reveal" && i === item.correct;
                const faded = phase === "reveal" && !isCorrect;
                return (
                  <div
                    key={o}
                    className={`pop-in flex min-h-[92px] items-center gap-4 rounded-[26px] px-7 ${st.cls} ${faded ? "scale-[0.97] [filter:grayscale(1)_opacity(0.35)]" : ""} ${isCorrect ? "scale-[1.03] ring-8 ring-coffee/30" : ""} transition`}
                    style={{ animationDelay: `${i * 70}ms` }}
                  >
                    <span className="text-5xl">{st.mark}</span>
                    <span className="font-display text-4xl">{o}</span>
                    <span className="ms-auto flex items-center gap-1">
                      {phase === "reveal" && picks[i]?.length ? (
                        <span className="pop-in flex flex-wrap gap-0.5 text-3xl" style={{ animationDelay: "250ms" }}>
                          {picks[i].slice(0, 8).join("")}
                          {picks[i].length > 8 && <span className="text-2xl">+{ar(picks[i].length - 8)}</span>}
                        </span>
                      ) : null}
                      {isCorrect && <span className="text-4xl">✅</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {phase === "question" && (
            <div className="mt-auto flex flex-wrap items-center gap-2 text-3xl">
              <span className="text-lg font-medium">جاوبوا:</span>
              {players.map((p) => (
                <span key={p.id} className={answeredIds.includes(p.id) ? "" : "opacity-25 grayscale"} title={p.name}>
                  {p.emoji}
                </span>
              ))}
            </div>
          )}
          {phase === "reveal" && (
            <div className="mt-auto flex flex-wrap items-center gap-2">
              <ReportButton questionId={item.id} questionText={item.question} page="fastest" />
              {leaderboard.map((p, i) => (
                <span
                  key={p.id}
                  className={`pop-in rounded-2xl px-4 py-2 text-xl ${i === 0 ? "bg-saffron" : "bg-white"}`}
                  style={{ animationDelay: `${300 + i * 90}ms` }}
                >
                  {p.emoji} {p.name} – <b>{ar(p.total)}</b>
                  {p.round ? (
                    <bdi dir="ltr" className="text-cardamom"> +{ar(p.round)}</bdi>
                  ) : null}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </HostShell>
  );
}
