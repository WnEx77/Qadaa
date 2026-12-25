"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import {
  DRAW_WORDS,
  type DrawWord,
  checkGuess,
  maskWord,
} from "@/lib/drawwords";
import { type GameOptions, opt } from "@/lib/options";
import {
  type DrawState,
  type PlayerAction,
  type TeamId,
  ar,
  drawChannelName,
  supabase,
} from "@/lib/room";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import { sfx } from "@/lib/sound";
import { shuffle } from "@/lib/words";
import { type InkOp, type Stroke, applyOps, paint } from "@/lib/ink";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const CHOOSE_SECONDS = 15;
const REVEAL_SECONDS = 6;

type Turn = {
  round: string;
  drawerId: string;
  options: DrawWord[];
  word: DrawWord | null;
  shown: number[];
};

function pickOptions(): DrawWord[] {
  const order = unseenFirst("draw", DRAW_WORDS, (w) => w.id);
  // وحدة من كل صعوبة، عشان الرسّام يختار حسب جرأته
  const byLevel = (l: number) => order.find((w) => w.level === l) ?? order[0];
  return [byLevel(1), byLevel(2), byLevel(3)];
}

export default function DrawHost({
  ctx,
  code,
  options,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
}) {
  const { onAction, publish, finish, sendPrivate } = ctx;
  const [setup] = useState(() => {
    const players = ctx.players.map((p) => ({
      id: p.id,
      name: p.name,
      emoji: p.emoji,
      team: p.team,
    }));
    const rounds = opt("draw", options, "rounds");
    const order: string[] = [];
    for (let r = 0; r < rounds; r++)
      order.push(...shuffle(players).map((p) => p.id));
    return {
      players,
      order,
      seconds: opt("draw", options, "seconds"),
      hints: opt("draw", options, "hints") === 1,
    };
  });
  const { players, order, seconds, hints } = setup;

  const [turnNo, setTurnNo] = useState(0);
  const [turn, setTurn] = useState<Turn>(() => ({
    round: crypto.randomUUID(),
    drawerId: order[0],
    options: pickOptions(),
    word: null,
    shown: [],
  }));
  const [phase, setPhase] = useState<DrawState["phase"]>("choose");
  const [secsLeft, setSecsLeft] = useState(CHOOSE_SECONDS);
  const [guessedIds, setGuessedIds] = useState<string[]>([]);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(players.map((p) => [p.id, 0])),
  );
  const [turnPoints, setTurnPoints] = useState<Record<string, number>>({});
  const [feed, setFeed] = useState<DrawState["feed"]>([]);
  const feedN = useRef(0);
  const turnRef = useRef(turn);
  const phaseRef = useRef(phase);
  const guessedRef = useRef<string[]>([]);
  const endsAt = useRef(0);
  useEffect(() => {
    turnRef.current = turn;
    phaseRef.current = phase;
  });

  const name = (id: string) => {
    const p = players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "؟";
  };
  const presentRef = useRef<string[]>([]);
  useEffect(() => {
    presentRef.current = players
      .filter((p) => ctx.players.some((x) => x.id === p.id))
      .map((p) => p.id);
  });

  /* ———— الرسمة: تجي من جوال الرسّام على قناة خاصة ———— */
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const frame = useRef(0);
  const redraw = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const c = canvasRef.current;
      if (c) paint(c, strokes.current);
    });
  }, []);

  useEffect(() => {
    const ch = supabase().channel(drawChannelName(code), {
      config: { broadcast: { self: false } },
    });
    ch.on("broadcast", { event: "ink" }, ({ payload }) => {
      const p = payload as { round: string; ops: InkOp[] };
      if (p.round !== turnRef.current.round) return;
      strokes.current = applyOps(strokes.current, p.ops);
      redraw();
    }).subscribe((s) => {
      // لو الشاشة تحدّثت وسط الرسمة، نطلب من الرسّام يرسلها كاملة
      if (s === "SUBSCRIBED")
        ch.send({
          type: "broadcast",
          event: "ink-need",
          payload: { round: turnRef.current.round },
        });
    });
    return () => void ch.unsubscribe();
  }, [code, redraw]);

  // كل دور يبدأ بلوحة فاضية
  useEffect(() => {
    strokes.current = [];
    redraw();
  }, [turn.round, redraw]);

  /* ———— الدور ———— */

  // الرسّام يشوف الخيارات بجواله، وبعد ما يختار يشوف الكلمة
  useEffect(() => {
    sendPrivate(turn.drawerId, {
      kind: "draw-word",
      round: turn.round,
      options: turn.word ? null : turn.options.map((o) => o.id),
      word: turn.word?.id ?? null,
    });
  }, [sendPrivate, turn]);
  useEffect(
    () => () => players.forEach((p) => sendPrivate(p.id, null)),
    [players, sendPrivate],
  );

  const choose = useCallback(
    (index: number) => {
      if (phaseRef.current !== "choose") return;
      const word = turnRef.current.options[index] ?? turnRef.current.options[0];
      markSeenIds("draw", [word.id]);
      setTurn((t) => ({ ...t, word }));
      endsAt.current = gameNow() + seconds * 1000;
      setSecsLeft(seconds);
      setPhase("draw");
      sfx.whoosh();
    },
    [seconds],
  );

  // لما يخلص الوقت ننتظر الشاشة تضغط «الرسمة الجاية»، ولما الكل يعرفها ننتقل لحالنا
  const [waitNext, setWaitNext] = useState(false);
  const reveal = useCallback((byTime = false) => {
    if (phaseRef.current !== "draw") return;
    setWaitNext(byTime);
    setPhase("reveal");
    endsAt.current = gameNow() + REVEAL_SECONDS * 1000;
    if (guessedRef.current.length) sfx.correct();
    else sfx.wrong();
  }, []);

  const nextTurn = useCallback(() => {
    const n = turnNo + 1;
    if (n >= order.length) {
      setPhase("over");
      sfx.win();
      return;
    }
    // نتخطى اللي طلعوا من الغرفة
    let i = n;
    while (i < order.length && !presentRef.current.includes(order[i])) i++;
    if (i >= order.length) {
      setPhase("over");
      return;
    }
    guessedRef.current = [];
    setGuessedIds([]);
    setTurnPoints({});
    setFeed([]);
    setTurnNo(i);
    setTurn({
      round: crypto.randomUUID(),
      drawerId: order[i],
      options: pickOptions(),
      word: null,
      shown: [],
    });
    endsAt.current = gameNow() + CHOOSE_SECONDS * 1000;
    setSecsLeft(CHOOSE_SECONDS);
    setPhase("choose");
  }, [turnNo, order]);

  // تلميح: نكشف حرف بنص الوقت وحرف ثاني بعد ثلاث أرباعه
  const hint = useCallback(
    (left: number) => {
      const t = turnRef.current;
      if (!t.word) return;
      const w = t.word.id;
      const want =
        left <= seconds * 0.25 && w.replace(/\s/g, "").length >= 4
          ? 2
          : left <= seconds * 0.5
            ? 1
            : 0;
      if (t.shown.length >= want) return;
      const hidden = [...w]
        .map((ch, i) => (ch !== " " && !t.shown.includes(i) ? i : -1))
        .filter((i) => i >= 0);
      if (hidden.length <= 1) return;
      const pick = hidden[Math.floor(Math.random() * hidden.length)];
      const next = { ...t, shown: [...t.shown, pick] };
      turnRef.current = next;
      setTurn(next);
    },
    [seconds],
  );

  // الساعة: وحدة لكل المراحل
  useEffect(() => {
    if (phase === "over") return;
    if (!endsAt.current) endsAt.current = gameNow() + CHOOSE_SECONDS * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt.current - gameNow()) / 1000));
      setSecsLeft(left);
      if (phase === "draw" && hints) hint(left);
      if (left > 0) return;
      if (phase === "choose") choose(Math.floor(Math.random() * 3));
      else if (phase === "draw") reveal(true);
      else if (phase === "reveal" && !waitNext) nextTurn();
    }, 250);
    return () => clearInterval(t);
  }, [phase, choose, reveal, nextTurn, hint, hints, waitNext]);

  /* ———— التخمينات من الجوالات ———— */
  useEffect(() => {
    onAction((a: PlayerAction) => {
      const t = turnRef.current;
      if (
        a.type === "draw-pick" &&
        a.round === t.round &&
        a.from === t.drawerId
      ) {
        choose(a.index);
        return;
      }
      if (
        a.type !== "draw-guess" ||
        a.round !== t.round ||
        phaseRef.current !== "draw" ||
        !t.word
      )
        return;
      if (
        a.from === t.drawerId ||
        guessedRef.current.includes(a.from) ||
        !players.some((p) => p.id === a.from)
      )
        return;
      const text = a.text.trim().slice(0, 30);
      if (!text) return;
      const result = checkGuess(text, t.word);
      const n = ++feedN.current;
      if (result === "ok") {
        const left = Math.max(0, (endsAt.current - gameNow()) / 1000);
        const points = Math.round(
          (50 + 50 * (left / seconds)) * (1 + (t.word.level - 1) * 0.25),
        );
        guessedRef.current = [...guessedRef.current, a.from];
        setGuessedIds(guessedRef.current);
        setScores((s) => ({
          ...s,
          [a.from]: (s[a.from] ?? 0) + points,
          [t.drawerId]: (s[t.drawerId] ?? 0) + 25,
        }));
        setTurnPoints((s) => ({
          ...s,
          [a.from]: points,
          [t.drawerId]: (s[t.drawerId] ?? 0) + 25,
        }));
        setFeed((f) =>
          [...f, { n, by: a.from, text: null, ok: true, near: false }].slice(
            -8,
          ),
        );
        sfx.correct();
        const guessers = presentRef.current.filter((id) => id !== t.drawerId);
        if (guessers.every((id) => guessedRef.current.includes(id)))
          setTimeout(reveal, 600);
      } else {
        setFeed((f) =>
          [
            ...f,
            {
              n,
              by: a.from,
              text: result === "near" ? null : text,
              ok: false,
              near: result === "near",
            },
          ].slice(-8),
        );
      }
    });
    return () => onAction(null);
  }, [onAction, players, seconds, choose, reveal]);

  useEffect(() => {
    publish({
      kind: "draw",
      phase,
      round: turn.round,
      turn: turnNo,
      totalTurns: order.length,
      drawerId: turn.drawerId,
      players: players.map(({ id, name, emoji }) => ({ id, name, emoji })),
      hint: turn.word ? maskWord(turn.word.id, turn.shown) : "",
      secsLeft,
      guessedIds,
      scores,
      feed,
      word:
        phase === "reveal" || phase === "over" ? (turn.word?.id ?? null) : null,
    });
  }, [
    publish,
    phase,
    turn,
    turnNo,
    order.length,
    players,
    secsLeft,
    guessedIds,
    scores,
    feed,
  ]);

  const finishGame = () => {
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    const list = players
      .map((p) => ({ ...p, score: scores[p.id] ?? 0 }))
      .sort((a, b) => b.score - a.score);
    finish({
      kind: "draw",
      headline: list[0]?.score
        ? `🎨 ${list[0].emoji} ${list[0].name} بطل الرسم والتخمين`
        : undefined,
      teamScores,
      players: list,
      solo: true,
    });
  };

  const ranked = [...players].sort(
    (a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0),
  );
  const drawer = name(turn.drawerId);

  if (phase === "over") {
    return (
      <HostShell title="🎨 ارسمها" code={code}>
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[190px] w-[160px]" />
          <h1 className="font-display text-5xl">خلصت الرسومات! 🎨</h1>
          <ol className="flex w-full max-w-[520px] flex-col gap-2">
            {ranked.map((p, i) => (
              <li
                key={p.id}
                className={`flex items-center justify-between rounded-2xl px-5 py-3 text-2xl ${i === 0 ? "bg-saffron" : "bg-white"}`}
              >
                <span>
                  {i === 0 ? "🏆 " : `${ar(i + 1)}. `}
                  {p.emoji} {p.name}
                </span>
                <span className="font-display">{ar(scores[p.id] ?? 0)}</span>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={finishGame}
            className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
          >
            النتيجة 🏆
          </button>
        </div>
      </HostShell>
    );
  }

  return (
    <HostShell
      title="🎨 ارسمها"
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            رسمة {ar(turnNo + 1)} من {ar(order.length)}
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
      {phase === "choose" && (
        <RoundSplash key={turn.round} text={`دور ${drawer} يرسم`} />
      )}
      <div className="flex flex-1 flex-col items-stretch justify-center gap-5 md:flex-row md:items-start">
        {/* اللوحة: تاخذ اللي يبقى بعد العمود الجانبي، عشان التخمينات والنقاط تبان دايم */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-3">
          <div className="flex w-full items-center justify-between gap-3">
            <span className="font-display text-3xl">
              {phase === "reveal" ? (
                <>
                  كانت: <span className="text-shemagh">{turn.word?.id}</span>
                </>
              ) : phase === "draw" && turn.word ? (
                <span dir="rtl" className="tracking-[0.15em]">
                  {maskWord(turn.word.id, turn.shown)}
                </span>
              ) : (
                `${drawer} يختار كلمة…`
              )}
            </span>
            {phase !== "reveal" && (
              <span
                className={`rounded-full px-4 py-1.5 font-display text-3xl ${phase === "draw" && secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}
              >
                ⏱️ {ar(secsLeft)}
              </span>
            )}
          </div>
          <div className="relative flex w-full justify-center">
            <canvas
              ref={canvasRef}
              width={1200}
              height={900}
              className="block rounded-[24px] bg-white shadow-[0_6px_0_rgba(59,36,24,0.15)]"
              style={{
                width: "min(100%, calc((100dvh - 230px) * 4 / 3))",
                aspectRatio: "4 / 3",
              }}
              aria-label={`رسمة ${drawer}`}
            />
            {phase === "choose" && (
              <div className="absolute inset-0 grid place-items-center rounded-[24px] bg-paper/80 text-center">
                <div className="flex flex-col items-center gap-2">
                  <Dallool mood="think" className="h-[160px] w-[136px]" />
                  <span className="font-display text-3xl">
                    {drawer} يختار من جواله 🤫
                  </span>
                  <button
                    type="button"
                    onClick={nextTurn}
                    className="text-[15px] opacity-70"
                  >
                    ⏭️ تخطّ الدور
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* الجانب: مين عرفها والتخمينات والنقاط */}
        <aside className="flex w-full flex-col gap-4 md:w-[260px] md:flex-none xl:w-[290px]">
          <div className="flex flex-col gap-2 rounded-[22px] bg-white p-4">
            <span className="font-display text-2xl">💬 التخمينات</span>
            {feed.length === 0 && (
              <span className="opacity-60">
                اكتبوا تخميناتكم من الجوالات ✍️
              </span>
            )}
            {feed.map((f) => (
              <span
                key={f.n}
                className={`pop-in rounded-xl px-3 py-1.5 ${f.ok ? "bg-mint font-bold" : f.near ? "bg-saffron" : "bg-sand"}`}
              >
                {name(f.by)}:{" "}
                {f.ok ? "عرفها! ✅" : f.near ? "قريب مرة 🔥" : f.text}
              </span>
            ))}
          </div>
          <div className="flex flex-col gap-1.5 rounded-[22px] bg-white p-4">
            <span className="font-display text-2xl">🏆 النقاط</span>
            {ranked.map((p) => (
              <span
                key={p.id}
                className="flex items-center justify-between text-lg"
              >
                <span>
                  {p.id === turn.drawerId
                    ? "🎨 "
                    : guessedIds.includes(p.id)
                      ? "✅ "
                      : ""}
                  {p.emoji} {p.name}
                </span>
                <span className="font-bold">
                  {ar(scores[p.id] ?? 0)}
                  {phase === "reveal" && turnPoints[p.id] ? (
                    <span className="text-cardamom">
                      {" "}
                      +{ar(turnPoints[p.id])}
                    </span>
                  ) : null}
                </span>
              </span>
            ))}
          </div>
          {phase === "draw" && (
            <button
              type="button"
              onClick={() => reveal(true)}
              className="self-start text-[15px] opacity-70"
            >
              اكشف الكلمة الحين
            </button>
          )}
          {phase === "reveal" && (
            <button
              type="button"
              onClick={nextTurn}
              className="rounded-[18px] bg-shemagh px-6 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              {turnNo + 1 >= order.length ? "النتيجة ←" : "الرسمة الجاية ←"}
            </button>
          )}
        </aside>
      </div>
    </HostShell>
  );
}
