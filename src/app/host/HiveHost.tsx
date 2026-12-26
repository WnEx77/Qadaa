"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow, usePaused } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import ReportButton from "@/components/ReportButton";
import RoundSplash from "@/components/RoundSplash";
import {
  type HiveQuestion,
  loadHivePool,
  pickLetters,
  winningPath,
} from "@/lib/hive";
import {
  type HiveState,
  type PlayerAction,
  type TeamId,
  ar,
  otherTeam,
} from "@/lib/room";
import { markSeenIds } from "@/lib/seen";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";
import { recordAnswers } from "@/lib/stats";

type Core = Omit<HiveState, "kind" | "letters"> & { q: HiveQuestion | null };

const R = 54; // نص قطر الخلية
const W = Math.sqrt(3) * R;
const H = 1.5 * R;
const PAD = 26;

function hexPoints(cx: number, cy: number, r: number) {
  return Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 180) * (60 * k - 90);
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
}
const center = (i: number, size: number) => {
  const r = Math.floor(i / size);
  const c = i % size;
  return { x: PAD + W / 2 + c * W + (r % 2 ? W / 2 : 0), y: PAD + R + r * H };
};
const viewBox = (size: number) => ({
  VB_W: PAD * 2 + W * size + W / 2,
  VB_H: PAD * 2 + R * 2 + H * (size - 1),
});

export default function HiveHost({
  ctx,
  code,
  options,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
}) {
  const [answerSeconds] = useState(() => opt("hive", options, "seconds"));
  const [size] = useState(() => opt("hive", options, "size"));
  const { VB_W, VB_H } = viewBox(size);
  const {
    players,
    teams,
    onAction,
    publish,
    finish,
    sendPresenter,
    presenterId,
  } = ctx;
  const [pool, setPool] = useState<Record<string, HiveQuestion[]> | null>(null);
  const [letters, setLetters] = useState<string[]>([]);
  const [error, setError] = useState(false);
  const used = useRef(new Set<string>());
  const [core, setCore] = useState<Core>(() => ({
    phase: "pick",
    owner: Array(size * size).fill(null),
    turn: Math.random() < 0.5 ? "a" : "b",
    cell: null,
    question: null,
    buzz: null,
    tried: [],
    answer: null,
    winner: null,
    path: null,
    seq: 0,
    q: null,
  }));
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    loadHivePool()
      .then((p) => {
        setPool(p);
        setLetters(pickLetters(p, size));
      })
      .catch(() => setError(true));
  }, [size]);

  const teamName = (t: TeamId) => {
    const x = teams.find((y) => y.id === t)!;
    return `${x.emoji} ${x.name}`;
  };

  /** سؤال جديد للحرف: ما نكرر لين تخلص أسئلة الحرف */
  const questionFor = useCallback(
    (letter: string): HiveQuestion | null => {
      const list = pool?.[letter] ?? [];
      const fresh =
        list.find((q) => !used.current.has(q.id)) ??
        list[Math.floor(Math.random() * list.length)];
      if (fresh) {
        used.current.add(fresh.id);
        markSeenIds("questions", [fresh.id]);
      }
      return fresh ?? null;
    },
    [pool],
  );

  const openCell = (i: number) => {
    if (core.phase !== "pick" || core.owner[i] !== null) return;
    const q = questionFor(letters[i]);
    if (!q) return;
    setShowAnswer(false);
    setUndoSnap(null);
    setCore((c) => ({
      ...c,
      phase: "question",
      cell: i,
      q,
      question: q.question,
      buzz: null,
      tried: [],
      answer: null,
      seq: c.seq + 1,
    }));
  };

  const newQuestion = () => {
    if (core.cell === null) return;
    const q = questionFor(letters[core.cell]);
    if (!q) return;
    setShowAnswer(false);
    setCore((c) => ({
      ...c,
      phase: "question",
      q,
      question: q.question,
      buzz: null,
      tried: [],
      answer: null,
      seq: c.seq + 1,
    }));
  };

  /** حكم: صح = الخانة لفريق اللي ضغط الجرس، غلط = الفرصة للفريق الثاني */
  const coreRef = useRef(core);
  useEffect(() => {
    coreRef.current = core;
  });
  // نسخة قبل آخر حكم: «تراجع» يرجعها، وتنمسح لما ينفتح حرف جديد
  const [undoSnap, setUndoSnap] = useState<Core | null>(null);
  const undo = () => {
    if (!undoSnap) return;
    setCore(undoSnap);
    setUndoSnap(null);
  };
  const judge = useCallback((correct: boolean) => {
    // للوحة الإدارة: السؤال انجاب صح، أو الفريقين غلطوا فيه
    const now = coreRef.current;
    if (now.phase === "buzzed") setUndoSnap(now);
    if (now.phase === "buzzed" && now.q) {
      if (correct) recordAnswers([{ id: now.q.id, answers: 1, correct: 1 }]);
      else if (now.tried.length + 1 >= 2)
        recordAnswers([{ id: now.q.id, answers: 1, correct: 0 }]);
    }
    if (correct) sfx.correct();
    else sfx.wrong();
    setCore((c) => {
      if (c.phase !== "buzzed" || !c.buzz || c.cell === null) return c;
      const team = c.buzz.team;
      if (correct) {
        const owner = [...c.owner];
        owner[c.cell] = team;
        const path = winningPath(owner, team, size);
        return {
          ...c,
          owner,
          phase: path ? "over" : "reveal",
          answer: c.q?.answer ?? null,
          winner: path ? team : null,
          path,
          turn: team,
        };
      }
      const tried = [...c.tried, team];
      // الفريقين غلطوا: الخانة تبقى فاضية، والدور ينتقل للفريق الثاني
      if (tried.length >= 2)
        return {
          ...c,
          phase: "reveal",
          tried,
          answer: c.q?.answer ?? null,
          buzz: c.buzz,
          turn: c.turn === "a" ? "b" : "a",
        };
      return { ...c, phase: "question", tried, buzz: null, seq: c.seq + 1 };
    });
  }, [size]);

  const playersRef = useRef(players);
  useEffect(() => {
    playersRef.current = players;
  });

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type === "buzz") {
        // المقدّم يعرف الجواب: ما يضغط الجرس
        if (a.from === presenterId) return;
        const p = playersRef.current.find((x) => x.id === a.from);
        if (!p) return;
        setCore((c) =>
          c.phase === "question" && a.seq === c.seq && !c.tried.includes(p.team)
            ? {
                ...c,
                phase: "buzzed",
                buzz: { id: p.id, name: `${p.emoji} ${p.name}`, team: p.team },
              }
            : c,
        );
      } else if (a.type === "judge" && a.from === presenterId) {
        judge(a.winner !== "none");
      }
    });
    return () => onAction(null);
  }, [onAction, judge, presenterId]);

  // المقدّم يشوف السؤال والجواب بجواله
  useEffect(() => {
    sendPresenter(
      core.q && core.phase !== "pick"
        ? { question: core.q.question, answer: core.q.answer }
        : null,
    );
  }, [sendPresenter, core.q, core.phase]);

  // وقت الجواب بعد الجرس: لو خلص تنحسب غلط
  const [secs, setSecs] = useState(answerSeconds);
  const buzzKey =
    core.phase === "buzzed" ? core.seq * 10 + core.tried.length : -1;
  const timeLeft = answerSeconds && buzzKey >= 0 ? secs : null;
  useEffect(() => {
    if (!answerSeconds || buzzKey < 0) return;
    const endsAt = gameNow() + answerSeconds * 1000;
    const tick = () => {
      const s = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecs(s);
      // خلص الوقت: ما نحسبها غلط لحالنا، الشاشة أو المقدّم يحكمون
      if (s === 0) {
        clearInterval(t);
        sfx.tick();
      }
    };
    const t = setInterval(tick, 250);
    tick();
    return () => clearInterval(t);
  }, [answerSeconds, buzzKey]);

  useEffect(() => {
    if (!letters.length) return;
    const { q, ...rest } = core;
    void q;
    publish({
      kind: "hive",
      letters,
      ...rest,
      timeLeft: core.phase === "buzzed" ? timeLeft : null,
    });
  }, [publish, core, letters, timeLeft]);

  useEffect(() => {
    if (core.phase === "buzzed") sfx.buzz();
    if (core.phase === "over") sfx.win();
  }, [core.phase]);

  // بعد ما يبين الجواب، نرجع لاختيار حرف
  const paused = usePaused();
  useEffect(() => {
    if (core.phase !== "reveal" || paused) return;
    const t = setTimeout(
      () =>
        setCore((c) =>
          c.phase === "reveal"
            ? {
                ...c,
                phase: "pick",
                cell: null,
                q: null,
                question: null,
                buzz: null,
                answer: null,
              }
            : c,
        ),
      3500,
    );
    return () => clearTimeout(t);
  }, [core.phase, paused]);

  const finishGame = () => {
    const count = (t: TeamId) => core.owner.filter((o) => o === t).length;
    const w = core.winner ?? (count("a") >= count("b") ? "a" : "b");
    finish({
      kind: "hive",
      headline: core.winner ? `${teamName(w)} وصّلوها! 🐝` : undefined,
      winnerTeam: core.winner ?? undefined,
      noWinner: !core.winner,
      teamScores: { a: count("a"), b: count("b") },
      players: playersRef.current.map((p) => ({
        id: p.id,
        name: p.name,
        emoji: p.emoji,
        team: p.team,
        score: 0,
      })),
    });
  };

  if (error || (pool && !letters.length)) {
    return (
      <HostShell title="🐝 وصّلها" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="sad" className="h-[230px] w-[195px]" />
          <p className="font-display text-3xl">ما قدرنا نجيب الأسئلة 😕</p>
          <button
            type="button"
            onClick={ctx.quit}
            className="rounded-2xl bg-white px-6 py-3 font-bold"
          >
            رجوع
          </button>
        </div>
      </HostShell>
    );
  }
  if (!letters.length) {
    return (
      <HostShell title="🐝 وصّلها" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="think" className="h-[230px] w-[195px]" />
          <p className="font-display text-3xl">دلّول يرتّب الخلية…</p>
        </div>
      </HostShell>
    );
  }

  const count = (t: TeamId) => core.owner.filter((o) => o === t).length;
  const cellLetter = core.cell !== null ? letters[core.cell] : "";
  const fill = (i: number) =>
    core.owner[i] === "a"
      ? "#FFC93C"
      : core.owner[i] === "b"
        ? "#9ED8A4"
        : core.cell === i
          ? "#FFD9DD"
          : "#FFFFFF";

  return (
    <HostShell
      title="🐝 وصّلها"
      code={code}
      right={
        <span className="flex items-center gap-2">
          {undoSnap && (
            <button
              type="button"
              onClick={undo}
              className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand"
            >
              ↩️ تراجع عن آخر حكم
            </button>
          )}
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
      {core.phase === "pick" && (
        <RoundSplash
          key={`p${core.seq}-${core.turn}`}
          text={`${teamName(core.turn)} يختارون`}
        />
      )}
      <div className="flex flex-1 flex-wrap items-center justify-center gap-8">
        {/* الخلية */}
        <div className="flex flex-col items-center gap-2">
          <span className="rounded-full bg-saffron px-4 py-1 text-[15px] font-bold">
            {teamName("a")} يوصّلون ↔ يمين ويسار – {ar(count("a"))}
          </span>
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            style={{ height: "min(64vh, 560px)", maxWidth: "92vw" }}
            role="img"
            aria-label="خلية الحروف"
          >
            {/* حدود الفرق */}
            <rect x="0" y="0" width={VB_W} height="12" rx="6" fill="#9ED8A4" />
            <rect
              x="0"
              y={VB_H - 12}
              width={VB_W}
              height="12"
              rx="6"
              fill="#9ED8A4"
            />
            <rect x="0" y="0" width="12" height={VB_H} rx="6" fill="#FFC93C" />
            <rect
              x={VB_W - 12}
              y="0"
              width="12"
              height={VB_H}
              rx="6"
              fill="#FFC93C"
            />
            {letters.map((l, i) => {
              const { x, y } = center(i, size);
              const free = core.owner[i] === null && core.phase === "pick";
              const onPath = core.path?.includes(i);
              return (
                <g
                  key={i}
                  onClick={() => openCell(i)}
                  className={free ? "cursor-pointer" : ""}
                  role={free ? "button" : undefined}
                  aria-label={free ? `حرف ${l}` : undefined}
                >
                  <polygon
                    points={hexPoints(x, y, R - 3)}
                    fill={fill(i)}
                    stroke={onPath ? "#D62839" : "#3B2418"}
                    strokeWidth={onPath ? 7 : 4}
                    strokeLinejoin="round"
                    className={free ? "transition hover:opacity-80" : ""}
                  />
                  <text
                    x={x}
                    y={y + 16}
                    textAnchor="middle"
                    fontFamily="QNums, Lalezar"
                    fontSize="46"
                    fill="#3B2418"
                    pointerEvents="none"
                  >
                    {l}
                  </text>
                </g>
              );
            })}
          </svg>
          <span className="rounded-full bg-mint px-4 py-1 text-[15px] font-bold">
            {teamName("b")} يوصّلون ↕ فوق وتحت – {ar(count("b"))}
          </span>
        </div>

        {/* اللوحة الجانبية */}
        <aside className="flex min-w-[320px] max-w-[520px] flex-1 flex-col gap-4">
          {core.phase === "pick" && (
            <div className="anim-in flex flex-col items-center gap-3 text-center">
              <Dallool mood="happy" className="h-[170px] w-[144px]" />
              <span
                className={`rounded-[20px] px-5 py-3 font-display text-4xl ${core.turn === "a" ? "bg-saffron" : "bg-mint"}`}
              >
                {teamName(core.turn)}
              </span>
              <span className="text-2xl">اختاروا حرف من الخلية 👆</span>
            </div>
          )}

          {(core.phase === "question" ||
            core.phase === "buzzed" ||
            core.phase === "reveal") &&
            core.q && (
              <div key={`q${core.seq}`} className="anim-in flex flex-col gap-4">
                <span className="self-start rounded-full bg-coffee px-4 py-1.5 font-display text-2xl text-paper">
                  حرف «{cellLetter}»
                </span>
                <h1 className="font-display text-5xl leading-snug">
                  {core.q.question}
                </h1>
                {core.phase === "question" && (
                  <span className="text-2xl">
                    🔔 اضغطوا الجرس من جوالاتكم!
                    {core.tried.length > 0 &&
                      ` (الفرصة لـ${teamName(otherTeam(core.tried[0]))})`}
                  </span>
                )}
                {core.phase === "buzzed" && core.buzz && (
                  <div className="flex flex-col gap-3">
                    <span
                      className={`pop-in self-start rounded-[20px] px-5 py-3 font-display text-4xl ${core.buzz.team === "a" ? "bg-saffron" : "bg-mint"}`}
                    >
                      🔔 {core.buzz.name}
                    </span>
                    {timeLeft !== null && (
                      <span
                        className={`count-pop self-start rounded-full px-5 py-2 font-display text-4xl ${timeLeft <= 3 ? "bg-shemagh text-white" : "bg-sand"}`}
                        key={timeLeft}
                      >
                        {timeLeft > 0 ? `⏱️ ${ar(timeLeft)}` : "⏰ خلص وقته، احكموا"}
                      </span>
                    )}
                    <span className="text-xl">
                      جاوب بصوت عالي، واحكموا من هنا أو من جوال المقدّم 👇
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => judge(true)}
                        className="rounded-[18px] bg-cardamom px-6 py-3 font-display text-3xl text-white"
                      >
                        ✅ صح
                      </button>
                      <button
                        type="button"
                        onClick={() => judge(false)}
                        className="rounded-[18px] bg-shemagh px-6 py-3 font-display text-3xl text-white"
                      >
                        ❌ غلط
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAnswer((v) => !v)}
                        className="rounded-[18px] bg-white px-4 py-3 font-medium"
                      >
                        {showAnswer ? `الجواب: ${core.q.answer}` : "👀 الجواب"}
                      </button>
                    </div>
                  </div>
                )}
                {core.phase === "reveal" && (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="pop-in rounded-[20px] bg-white px-5 py-3 font-display text-3xl">
                      الجواب: {core.q.answer}
                    </span>
                    <ReportButton
                      questionId={core.q.id}
                      questionText={core.q.question}
                      page="hive"
                    />
                  </div>
                )}
                {core.phase === "question" && (
                  <button
                    type="button"
                    onClick={newQuestion}
                    className="self-start rounded-full bg-white px-4 py-2 font-medium"
                  >
                    🔄 سؤال ثاني لنفس الحرف
                  </button>
                )}
              </div>
            )}

          {core.phase === "over" && core.winner && (
            <div className="anim-in flex flex-col items-center gap-3 text-center">
              <Dallool mood="wow" className="h-[190px] w-[160px]" />
              <span className="font-display text-5xl">
                🏆 {teamName(core.winner)} وصّلوها!
              </span>
              <button
                type="button"
                onClick={finishGame}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                النتيجة 🏆
              </button>
            </div>
          )}
        </aside>
      </div>
    </HostShell>
  );
}
