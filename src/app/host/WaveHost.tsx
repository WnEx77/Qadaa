"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { type GameOptions, opt } from "@/lib/options";
import { type PlayerAction, type WaveState, ar } from "@/lib/room";
import { type WaveCard, pickCards, randomTarget, wavePoints } from "@/lib/wave";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const CLUE_SECS = 60;
const TITLE = "📡 على نفس الموجة";
const COLORS = ["#d62839", "#3fa34d", "#2f6fd6", "#8e44ad", "#e67e22", "#16a085", "#c0398b", "#795548", "#34495e", "#b8860b"];

/** المقياس على التلفزيون: طرفين، وعلامات التخمين، والهدف بعد الكشف */
function Dial({
  card,
  target,
  marks,
}: {
  card: { left: string; right: string };
  target: number | null;
  marks: { id: string; value: number; label: string; color: string }[];
}) {
  return (
    <div className="flex flex-col gap-3">
      <div dir="ltr" className="flex items-end justify-between gap-4 font-display text-[clamp(26px,3vw,46px)]">
        <span className="rounded-2xl bg-sky-100 px-4 py-1">{card.left}</span>
        <span className="rounded-2xl bg-rose px-4 py-1">{card.right}</span>
      </div>
      {/* المقياس يمشي من اليسار لليمين مثل الجوال */}
      <div dir="ltr" className="relative h-24 rounded-full border-4 border-coffee bg-gradient-to-r from-sky-200 via-paper to-rose">
        {target !== null && (
          // المناطق داخل حدود المقياس المدوّرة، ما تطلع برا
          <div className="absolute inset-0 overflow-hidden rounded-full">
            <div className="absolute inset-y-0 bg-saffron/50" style={{ left: `${Math.max(0, target - 18)}%`, width: `${Math.min(100, target + 18) - Math.max(0, target - 18)}%` }} />
            <div className="absolute inset-y-0 bg-saffron/80" style={{ left: `${Math.max(0, target - 10)}%`, width: `${Math.min(100, target + 10) - Math.max(0, target - 10)}%` }} />
            <div className="absolute inset-y-0 bg-cardamom" style={{ left: `${Math.max(0, target - 5)}%`, width: `${Math.min(100, target + 5) - Math.max(0, target - 5)}%` }} />
          </div>
        )}
        {marks.map((m) => (
          <div key={m.id} className="pop-in absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${m.value}%` }}>
            <span className="h-14 w-2 rounded-full" style={{ background: m.color }} />
            <span className="mt-1 whitespace-nowrap rounded-full bg-white px-2 text-lg shadow" style={{ color: m.color }}>
              {m.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** على نفس الموجة: الملمّح يشوف الهدف بجواله ويكتب تلميح، والباقين يحطون المؤشر */
export default function WaveHost({ ctx, code, options, preload }: { ctx: HostContext; code: string; options?: GameOptions; preload?: WaveCard[] }) {
  const { onAction, publish, finish, sendPrivate } = ctx;
  const [setup] = useState(() => {
    const players = ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji }));
    const total = Math.min(16, players.length * opt("wave", options, "cycles"));
    const cards = preload ?? pickCards(total);
    return {
      secs: opt("wave", options, "seconds"),
      players,
      rounds: cards.map((card, i) => ({ card, giver: players[i % players.length]?.id ?? "", target: randomTarget() })),
    };
  });
  const { secs, players, rounds } = setup;
  const total = rounds.length;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<WaveState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [clue, setClue] = useState<string | null>(null);
  const [guesses, setGuesses] = useState<Record<string, number>>({});
  const [points, setPoints] = useState<Record<string, number> | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const guessesRef = useRef<Record<string, number>>({});
  const round = rounds[index] ?? null;
  const rid = `${code}-w${index}`;
  const colorOf = (id: string) => COLORS[Math.max(0, players.findIndex((p) => p.id === id)) % COLORS.length];

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });
  const presentIds = players.filter((x) => ctx.players.some((y) => y.id === x.id)).map((x) => x.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });
  const guessers = presentIds.filter((id) => id !== round?.giver);

  // الهدف يروح لجوال الملمّح بس
  useEffect(() => {
    if (round && phase !== "ready") sendPrivate(round.giver, { kind: "wave-target", round: rid, target: round.target });
  }, [round, rid, phase, sendPrivate]);

  const reveal = useCallback(() => {
    if (phaseRef.current !== "guess" || !round) return;
    phaseRef.current = "reveal";
    const pts: Record<string, number> = {};
    const g = guessesRef.current;
    const ids = Object.keys(g);
    for (const id of ids) pts[id] = wavePoints(g[id], round.target);
    pts[round.giver] = ids.length ? Math.round(ids.reduce((n, id) => n + pts[id], 0) / ids.length) : 0;
    setPoints(pts);
    setScores((old) => {
      const n = { ...old };
      for (const [id, v] of Object.entries(pts)) n[id] = (n[id] ?? 0) + v;
      return n;
    });
    if (Object.values(pts).some((v) => v >= 7)) sfx.correct();
    else sfx.wrong();
    setPhase("reveal");
  }, [round]);

  const skip = useCallback(() => {
    // الملمّح طوّل أو طلع: نروح للجولة الجاية بدون نقاط
    phaseRef.current = "reveal";
    setPoints({});
    setPhase("reveal");
  }, []);

  useEffect(() => {
    if (phase !== "ready" && phase !== "clue" && phase !== "guess") return;
    const s = phase === "ready" ? READY : phase === "clue" ? CLUE_SECS : secs;
    const endsAt = gameNow() + s * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "ready") {
        setSecsLeft(CLUE_SECS);
        setPhase("clue");
      } else if (phase === "clue") skip();
      else reveal();
    }, 200);
    return () => clearInterval(t);
  }, [phase, index, secs, reveal, skip]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (!round || !players.some((x) => x.id === a.from)) return;
      if (a.type === "wave-clue" && a.rid === rid && phaseRef.current === "clue" && a.from === round.giver) {
        const text = String(a.text ?? "").trim().slice(0, 40);
        if (!text || /[0-9٠-٩۰-۹٪%]/.test(text)) return;
        phaseRef.current = "guess";
        setClue(text);
        sfx.whoosh();
        setSecsLeft(secs);
        setPhase("guess");
      }
      if (a.type === "wave-guess" && a.rid === rid && phaseRef.current === "guess" && a.from !== round.giver) {
        if (guessesRef.current[a.from] !== undefined) return;
        const v = Math.round(Number(a.value));
        if (!Number.isFinite(v) || v < 0 || v > 100) return;
        guessesRef.current = { ...guessesRef.current, [a.from]: v };
        setGuesses(guessesRef.current);
        sfx.pop();
        if (presentRef.current.filter((id) => id !== round.giver).every((id) => guessesRef.current[id] !== undefined)) reveal();
      }
    });
    return () => onAction(null);
  }, [onAction, rid, round, players, secs, reveal]);

  const next = () => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    guessesRef.current = {};
    setGuesses({});
    setClue(null);
    setPoints(null);
    setSecsLeft(READY);
    setIndex((i) => i + 1);
    setPhase("ready");
  };

  useEffect(() => {
    if (!round) return;
    publish({
      kind: "wave",
      phase,
      rid,
      index,
      total,
      secsLeft,
      players,
      giverId: round.giver,
      card: { left: round.card.left, right: round.card.right },
      clue,
      submittedIds: Object.keys(guesses),
      target: phase === "reveal" ? round.target : null,
      guesses: phase === "reveal" ? guesses : null,
      points: phase === "reveal" ? points : null,
      scores,
    });
  }, [publish, phase, rid, index, total, secsLeft, players, round, clue, guesses, points, scores]);

  const finishGame = () => {
    const ranked = players.map((x) => ({ ...x, team: "a" as const, score: scores[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    finish({
      kind: "wave",
      headline: best?.score ? `👑 ${best.emoji} ${best.name} على نفس موجة الكل` : undefined,
      teamScores: { a: 0, b: 0 },
      players: ranked,
      solo: true,
    });
  };

  const nameOf = (id: string) => {
    const x = players.find((y) => y.id === id);
    return x ? `${x.emoji} ${x.name}` : "";
  };
  const totals = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));

  const right = (
    <span className="flex items-center gap-2">
      <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
        جولة {ar(Math.min(index + 1, total))} من {ar(total)}
      </span>
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        ننهيها ⏹️
      </button>
    </span>
  );

  if (!round) return null;
  const marks =
    phase === "reveal"
      ? Object.entries(guesses).map(([id, v]) => ({ id, value: v, label: players.find((p) => p.id === id)?.emoji ?? "", color: colorOf(id) }))
      : [];

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`جولة ${ar(index + 1)}`} sub={`الملمّح: ${nameOf(round.giver)}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="think" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">{nameOf(round.giver)} يلمّح هالمرة 📡</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase !== "ready" && phase !== "over" && (
        <div className="anim-in flex flex-1 flex-col justify-center gap-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-white px-4 py-2 text-xl font-medium">📡 الملمّح: {nameOf(round.giver)}</span>
            {phase !== "reveal" ? (
              <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
            ) : (
              <button type="button" onClick={next} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
                {index + 1 >= total ? "النتيجة 🏆" : "الجولة الجاية ←"}
              </button>
            )}
          </div>
          <p className="text-center font-display text-[clamp(34px,4.4vw,70px)] leading-tight">
            {phase === "clue" ? `${players.find((p) => p.id === round.giver)?.name ?? ""} يفكّر بتلميح… 🤔` : clue ? `«${clue}»` : "ما وصل تلميح 😅"}
          </p>
          <Dial card={round.card} target={phase === "reveal" && clue ? round.target : null} marks={marks} />
          {phase === "guess" && (
            <div className="flex flex-wrap justify-center gap-2">
              {guessers.map((id) => (
                <span key={id} className={`rounded-2xl px-4 py-1.5 text-lg ${guesses[id] !== undefined ? "bg-mint" : "bg-white opacity-60"}`}>
                  {nameOf(id)} {guesses[id] !== undefined ? "✅" : "⏳"}
                </span>
              ))}
              <button type="button" onClick={reveal} className="rounded-full bg-white px-5 py-2 font-medium">
                اكشف الحين
              </button>
            </div>
          )}
          {phase === "clue" && (
            <button type="button" onClick={skip} className="self-center rounded-full bg-white px-5 py-2 font-medium">
              ⏭️ تخطّ هالجولة
            </button>
          )}
          {phase === "reveal" && points && clue && (
            <div className="flex flex-wrap justify-center gap-2">
              {[round.giver, ...Object.keys(guesses)].map((id) => (
                <span key={id} className="rounded-full bg-white px-4 py-2 text-xl" style={{ boxShadow: `inset 0 -4px 0 ${colorOf(id)}` }}>
                  {id === round.giver ? "📡 " : ""}
                  {nameOf(id)} <b dir="ltr">+{ar(points[id] ?? 0)}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين على نفس موجتكم؟ 📡</h1>
          <div className="flex w-full max-w-[640px] flex-col gap-2">
            {totals.map((x, i) => (
              <div key={x.id} className={`flex items-center justify-between rounded-[20px] px-5 py-3 text-2xl ${i === 0 ? "bg-saffron" : "bg-white"}`}>
                <span className="font-medium">
                  {["🥇", "🥈", "🥉"][i] ?? ""} {x.emoji} {x.name}
                </span>
                <span className="font-display text-3xl">{ar(scores[x.id] ?? 0)}</span>
              </div>
            ))}
          </div>
          <button type="button" onClick={finishGame} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
            النتيجة 🏆
          </button>
        </div>
      )}
    </HostShell>
  );
}
