"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import ReportButton from "@/components/ReportButton";
import { type GameOptions, opt } from "@/lib/options";
import { type Proverb, loadProverbs, markProverbSeen } from "@/lib/proverbs";
import { type PlayerAction, type ProverbState, type TeamId, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import { recordAnswers } from "@/lib/stats";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const COUNTDOWN = 3;
const REVEAL_SECONDS = 5;
const RIGHT = 100;
const WRONG = 50;

type Core = Omit<ProverbState, "kind" | "players" | "total" | "start" | "answer"> & { showStart: boolean };

export default function ProverbHost({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const { onAction, publish, finish, sendPresenter, presenterId } = ctx;
  const [setup] = useState(() => ({
    count: opt("proverb", options, "count"),
    openSeconds: opt("proverb", options, "open"),
    answerSeconds: opt("proverb", options, "seconds"),
    // المقدّم يعرف الأجوبة، فما يلعب
    players: ctx.players.filter((p) => p.id !== ctx.presenterId).map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team })),
  }));
  const { count, openSeconds, answerSeconds, players } = setup;
  const [list, setList] = useState<Proverb[] | null>(null);
  const [error, setError] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  /** انكشف الجواب على الشاشة بهالمثل؟ لو إيه ما يرجع للباقين بعد الغلط */
  const peeked = useRef(false);
  const [core, setCore] = useState<Core>(() => ({
    phase: "countdown",
    index: 0,
    seq: 0,
    showStart: false,
    buzz: null,
    locked: [],
    secsLeft: COUNTDOWN,
    scores: Object.fromEntries(players.map((p) => [p.id, 0])),
    result: null,
  }));
  const coreRef = useRef(core);
  useEffect(() => {
    coreRef.current = core;
  });
  const endsAt = useRef(0);

  useEffect(() => {
    loadProverbs(count)
      .then((l) => (l.length ? setList(l) : setError(true)))
      .catch(() => setError(true));
  }, [count]);

  const item = list?.[core.index] ?? null;
  const name = (id: string | null) => {
    const p = players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "؟";
  };
  const presentRef = useRef<string[]>([]);
  useEffect(() => {
    presentRef.current = players.filter((p) => ctx.players.some((x) => x.id === p.id)).map((p) => p.id);
  });

  const reveal = useCallback(
    (result: Core["result"]) => {
      const c = coreRef.current;
      const p = list?.[c.index];
      if (p) {
        markProverbSeen(p.id);
        recordAnswers([{ id: p.id, answers: 1, correct: result?.kind === "correct" ? 1 : 0 }]);
      }
      setShowAnswer(false);
      peeked.current = false;
      endsAt.current = gameNow() + REVEAL_SECONDS * 1000;
      setCore((x) => ({ ...x, phase: "reveal", secsLeft: REVEAL_SECONDS, timeUp: false, showStart: true, buzz: null, result }));
    },
    [list],
  );

  // نسخة قبل آخر حكم: «تراجع» يرجعها، وتنمسح مع المثل الجاي
  const [undoSnap, setUndoSnap] = useState<Core | null>(null);
  // لو فيه حكم يتراجع عنه، الكشف ما ينتقل لحاله: ينتظر «المثل الجاي» عشان يلحق المقدّم يتراجع
  const undoRef = useRef<Core | null>(null);
  useEffect(() => {
    undoRef.current = undoSnap;
  }, [undoSnap]);
  const undo = () => {
    if (!undoSnap) return;
    endsAt.current = gameNow() + (answerSeconds || 0) * 1000;
    setCore({ ...undoSnap, timeUp: false, secsLeft: answerSeconds });
    setUndoSnap(null);
  };

  /** الحكم: صح = نقاط وينكشف المثل، غلط = ينقص ويطلع من هالمثل والباقين يكملون */
  const verdict = useCallback(
    (ok: boolean, timeout = false) => {
      const c = coreRef.current;
      if (c.phase !== "buzzed" || !c.buzz) return;
      setUndoSnap(c);
      const id = c.buzz.id;
      if (ok) {
        sfx.correct();
        setCore((x) => ({ ...x, scores: { ...x.scores, [id]: (x.scores[id] ?? 0) + RIGHT } }));
        reveal({ kind: "correct", by: id });
        return;
      }
      sfx.wrong();
      const locked = [...c.locked, id];
      setCore((x) => ({ ...x, locked, scores: { ...x.scores, [id]: (x.scores[id] ?? 0) - WRONG } }));
      const left = presentRef.current.filter((p) => !locked.includes(p));
      // لو الجواب انكشف على الشاشة الكل شافه، فما يرجع المثل للباقين
      if (!left.length || peeked.current) {
        reveal({ kind: timeout ? "timeout" : "wrong", by: id });
        return;
      }
      // المثل يرجع للباقين
      endsAt.current = gameNow() + openSeconds * 1000;
      setCore((x) => ({
        ...x,
        phase: "open",
        seq: x.seq + 1,
        showStart: true,
        buzz: null,
        secsLeft: openSeconds,
        timeUp: false,
        result: { kind: timeout ? "timeout" : "wrong", by: id },
      }));
    },
    [reveal, openSeconds],
  );

  /** محد جاوب: ينكشف المثل (بعد ما يخلص الوقت) */
  const revealNobody = useCallback(() => {
    sfx.wrong();
    reveal({ kind: coreRef.current.locked.length ? "wrong" : "nobody", by: null });
  }, [reveal]);

  const next = useCallback(() => {
    const c = coreRef.current;
    if (!list || c.index + 1 >= list.length) {
      setCore((x) => ({ ...x, phase: "over" }));
      sfx.win();
      return;
    }
    endsAt.current = gameNow() + COUNTDOWN * 1000;
    setUndoSnap(null);
    setCore((x) => ({ ...x, phase: "countdown", index: x.index + 1, secsLeft: COUNTDOWN, showStart: false, buzz: null, locked: [], result: null }));
  }, [list]);

  // الساعة
  useEffect(() => {
    if (!list || core.phase === "over") return;
    if (!endsAt.current) endsAt.current = gameNow() + COUNTDOWN * 1000;
    const phase = core.phase;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt.current - gameNow()) / 1000));
      setCore((x) => (x.secsLeft === left ? x : { ...x, secsLeft: left }));
      if (left > 0) return;
      clearInterval(t);
      if (phase === "countdown") {
        endsAt.current = gameNow() + openSeconds * 1000;
        sfx.whoosh();
        setCore((x) => ({ ...x, phase: "open", seq: x.seq + 1, showStart: true, secsLeft: openSeconds, timeUp: false }));
      } else if (phase === "open" || (phase === "buzzed" && answerSeconds)) {
        // خلص الوقت: ما ننتقل لحالنا، الشاشة أو المقدّم يقررون
        sfx.tick();
        setCore((x) => (x.phase === phase ? { ...x, timeUp: true } : x));
      } else if (phase === "reveal" && !undoRef.current) next();
    }, 200);
    return () => clearInterval(t);
  }, [list, core.phase, core.seq, core.index, openSeconds, answerSeconds, reveal, verdict, next]);

  // الجرس والحكم من الجوالات
  useEffect(() => {
    onAction((a: PlayerAction) => {
      const c = coreRef.current;
      if (a.type === "buzz") {
        if (c.phase !== "open" || a.seq !== c.seq || c.locked.includes(a.from)) return;
        const p = players.find((x) => x.id === a.from);
        if (!p) return;
        sfx.buzz();
        // المثل يختفي أول ما أحد يضغط
        endsAt.current = gameNow() + (answerSeconds || 0) * 1000;
        setCore((x) =>
          x.phase === "open" && x.seq === a.seq
            ? { ...x, phase: "buzzed", showStart: false, buzz: { id: p.id, name: `${p.emoji} ${p.name}` }, secsLeft: answerSeconds, timeUp: false, result: null }
            : x,
        );
      } else if (a.type === "verdict" && a.from === presenterId && a.seq === c.seq) {
        // بعد ما يخلص وقت الجرس: «محد جاوب» تكشف المثل
        if (c.phase === "open" && c.timeUp) revealNobody();
        else verdict(a.ok);
      }
    });
    return () => onAction(null);
  }, [onAction, players, presenterId, answerSeconds, verdict, revealNobody]);

  // المقدّم يشوف المثل كامل بجواله
  useEffect(() => {
    sendPresenter(item && core.phase !== "over" ? { question: item.start, answer: item.end } : null);
  }, [sendPresenter, item, core.phase]);

  useEffect(() => {
    if (!list) return;
    publish({
      kind: "proverb",
      phase: core.phase,
      index: core.index,
      total: list.length,
      seq: core.seq,
      start: core.showStart && item ? item.start : null,
      answer: core.phase === "reveal" && item ? item.end : null,
      buzz: core.buzz,
      locked: core.locked,
      secsLeft: core.secsLeft,
      timeUp: core.timeUp,
      scores: core.scores,
      players: players.map(({ id, name, emoji }) => ({ id, name, emoji })),
      result: core.result,
    });
  }, [publish, list, item, core, players]);

  const finishGame = () => {
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    const ranked = players.map((p) => ({ ...p, score: core.scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score);
    finish({
      kind: "proverb",
      headline: (ranked[0]?.score ?? 0) > 0 ? `📜 ${ranked[0].emoji} ${ranked[0].name} شيخ الأمثال` : undefined,
      teamScores,
      players: ranked,
      solo: true,
    });
  };

  if (error) {
    return (
      <HostShell title="📜 كمّل المثل" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="sad" className="h-[230px] w-[195px]" />
          <p className="font-display text-3xl">ما قدرنا نجيب الأمثال 😕</p>
          <button type="button" onClick={ctx.quit} className="rounded-2xl bg-white px-6 py-3 font-bold">
            رجوع
          </button>
        </div>
      </HostShell>
    );
  }
  if (!list || !item) {
    return (
      <HostShell title="📜 كمّل المثل" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="think" className="h-[230px] w-[195px]" />
          <p className="font-display text-3xl">دلّول يتذكر الأمثال…</p>
        </div>
      </HostShell>
    );
  }

  const ranked = [...players].sort((a, b) => (core.scores[b.id] ?? 0) - (core.scores[a.id] ?? 0));

  return (
    <HostShell
      title="📜 كمّل المثل"
      code={code}
      right={
        <span className="flex items-center gap-2">
          {undoSnap && (
            <button type="button" onClick={undo} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
              ↩️ تراجع عن آخر حكم
            </button>
          )}
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            مثل {ar(core.index + 1)} من {ar(list.length)}
          </span>
          <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
            ننهيها ⏹️
          </button>
        </span>
      }
    >
      <div className="flex flex-1 flex-wrap items-center justify-center gap-8">
        <section className="flex min-w-[340px] max-w-[860px] flex-[2] flex-col items-center gap-5 text-center">
          {core.phase === "countdown" && (
            <>
              <p className="text-2xl">جهّزوا أصابعكم على الجرس 🔔</p>
              <span key={core.secsLeft} className="count-pop font-display text-[160px] leading-none text-shemagh">
                {ar(core.secsLeft)}
              </span>
            </>
          )}

          {core.phase === "open" && (
            <>
              {core.result?.kind === "wrong" || core.result?.kind === "timeout" ? (
                <span className="rounded-full bg-rose px-4 py-1.5 text-xl">
                  {name(core.result.by)} {core.result.kind === "timeout" ? "خلص وقته ⏰" : "غلط ❌"} – الفرصة للباقين
                </span>
              ) : (
                <span className="text-2xl">كمّلوا المثل! أول واحد يضغط الجرس 🔔</span>
              )}
              <h1 key={core.seq} className="pop-in font-display text-[clamp(48px,6.5vw,96px)] leading-tight">
                {item.start} <span className="text-shemagh">…</span>
              </h1>
              {core.timeUp ? (
                <div className="flex flex-col items-center gap-3">
                  <span className="rounded-full bg-shemagh px-5 py-2 font-display text-3xl text-white">⏰ خلص الوقت</span>
                  <span className="text-xl">الجرس للحين مفتوح. أحد عرفه؟ وإلا اكشفوه</span>
                  <button
                    type="button"
                    onClick={revealNobody}
                    className="rounded-[18px] bg-coffee px-8 py-3 font-display text-2xl text-paper"
                  >
                    🙅 محد جاوب، اكشف المثل
                  </button>
                </div>
              ) : (
                <span className={`rounded-full px-5 py-2 font-display text-3xl ${core.secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>
                  ⏱️ {ar(core.secsLeft)}
                </span>
              )}
            </>
          )}

          {core.phase === "buzzed" && core.buzz && (
            <>
              <Dallool mood="wow" className="h-[170px] w-[144px]" />
              <span className="pop-in rounded-[24px] bg-saffron px-8 py-4 font-display text-6xl">🔔 {core.buzz.name}</span>
              <span className="text-2xl">كمّل المثل بصوت عالي! 🗣️</span>
              {answerSeconds > 0 && (
                <span
                  key={core.secsLeft}
                  className={`count-pop rounded-full px-5 py-2 font-display text-4xl ${core.secsLeft <= 3 ? "bg-shemagh text-white" : "bg-white"}`}
                >
                  {core.timeUp ? "⏰ خلص وقته، احكموا" : `⏱️ ${ar(core.secsLeft)}`}
                </span>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => verdict(true)} className="rounded-[18px] bg-cardamom px-8 py-3 font-display text-3xl text-white">
                  ✅ صح
                </button>
                <button type="button" onClick={() => verdict(false)} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white">
                  ❌ غلط
                </button>
                {!presenterId && (
                  <button
                    type="button"
                    onPointerDown={() => {
                      peeked.current = true;
                      setShowAnswer(true);
                    }}
                    onPointerUp={() => setShowAnswer(false)}
                    onPointerLeave={() => setShowAnswer(false)}
                    onPointerCancel={() => setShowAnswer(false)}
                    title="اضغط مطوّل. لو انكشف الجواب والحكم غلط، المثل ما يرجع للباقين"
                    className="select-none rounded-[18px] bg-white px-4 py-3 font-medium"
                  >
                    {showAnswer ? `الجواب: ${item.end}` : "👀 الجواب (اضغط مطوّل)"}
                  </button>
                )}
              </div>
              {presenterId && <span className="text-[15px] opacity-70">المقدّم يقدر يحكم من جواله</span>}
            </>
          )}

          {core.phase === "reveal" && (
            <>
              <span className="text-2xl">
                {core.result?.kind === "correct"
                  ? `${name(core.result.by)} جابها! +${ar(RIGHT)} 🎉`
                  : core.result?.kind === "nobody"
                    ? "محد ضغط الجرس 😅"
                    : "محد جابها 😅"}
              </span>
              <h1 className="pop-in font-display text-[clamp(44px,6vw,88px)] leading-tight">
                {item.start} <span className="text-cardamom">{item.end}</span>
              </h1>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={next}
                  className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                >
                  {core.index + 1 >= list.length ? "النتيجة ←" : "المثل الجاي ←"}
                </button>
                <ReportButton questionId={item.id} questionText={`كمّل المثل: ${item.start} …`} page="proverb" />
              </div>
            </>
          )}

          {core.phase === "over" && (
            <>
              <Dallool mood="wow" className="h-[190px] w-[160px]" />
              <h1 className="font-display text-5xl">خلصت الأمثال! 📜</h1>
              <button
                type="button"
                onClick={finishGame}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                النتيجة 🏆
              </button>
            </>
          )}
        </section>

        <aside className="flex w-[280px] flex-col gap-1.5 rounded-[22px] bg-white p-4">
          <span className="font-display text-2xl">🏆 النقاط</span>
          {ranked.map((p) => (
            <span key={p.id} className={`flex items-center justify-between text-lg ${core.locked.includes(p.id) ? "opacity-50" : ""}`}>
              <span>
                {core.buzz?.id === p.id ? "🔔 " : core.locked.includes(p.id) ? "❌ " : ""}
                {p.emoji} {p.name}
              </span>
              <span className="font-bold">{ar(core.scores[p.id] ?? 0)}</span>
            </span>
          ))}
          <span className="mt-2 text-sm opacity-70">
            صح +{ar(RIGHT)}، غلط −{ar(WRONG)}
          </span>
        </aside>
      </div>
    </HostShell>
  );
}
