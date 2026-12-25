"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { matches } from "@/lib/answer-match";
import { EMOJI_CATS, EMOJI_PUZZLES, type EmojiCat, type EmojiPuzzle, answerShape, emojiPoints } from "@/lib/emoji";
import { type GameOptions, opt } from "@/lib/options";
import { type EmojiState, type PlayerAction, ar } from "@/lib/room";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const AUTO_NEXT = 9;
const TITLE = "😎 إيموجي";
export const EMOJI_CAT_IDS: (EmojiCat | null)[] = [null, "screen", "proverb", "place", "food", "misc"];

/** كم إيموجي في اللغز (الرموز المركبة تنحسب وحدة) */
function emojiCount(s: string) {
  const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return Math.max(2, [...seg.segment(s.replace(/\s+/g, ""))].length);
}

function pickPuzzles(count: number, cat: EmojiCat | null): EmojiPuzzle[] {
  const pool = EMOJI_PUZZLES.filter((p) => !cat || p.cat === cat);
  return unseenFirst("emoji", pool, (p) => p.id).slice(0, count);
}

/** إيموجي: لغز على التلفزيون، والكل يكتب جوابه بجواله. الأسرع ياخذ أكثر */
export default function EmojiHost({ ctx, code, options, preload }: { ctx: HostContext; code: string; options?: GameOptions; preload?: EmojiPuzzle[] }) {
  const { onAction, publish, finish } = ctx;
  const [setup] = useState(() => {
    const cat = EMOJI_CAT_IDS[opt("emoji", options, "cat")] ?? null;
    const count = opt("emoji", options, "count");
    return {
      secs: opt("emoji", options, "seconds"),
      list: preload ?? pickPuzzles(count, cat),
      players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
    };
  });
  const { secs, list, players } = setup;
  const total = list.length;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<EmojiState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [solved, setSolved] = useState<{ id: string; pts: number }[]>([]);
  const [misses, setMisses] = useState<Record<string, number>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [nextIn, setNextIn] = useState(AUTO_NEXT);
  const solvedRef = useRef<{ id: string; pts: number }[]>([]);
  const p = list[index] ?? null;
  const rid = `${code}-e${index}`;

  const presentIds = players.filter((x) => ctx.players.some((y) => y.id === x.id)).map((x) => x.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });
  const reveal = useCallback(() => {
    if (phaseRef.current !== "open") return;
    phaseRef.current = "reveal";
    if (solvedRef.current.length) sfx.correct();
    else sfx.wrong();
    setNextIn(AUTO_NEXT);
    setPhase("reveal");
  }, []);

  useEffect(() => {
    if (p) markSeenIds("emoji", [p.id]);
  }, [p]);

  useEffect(() => {
    if (phase !== "ready" && phase !== "open") return;
    const s = phase === "ready" ? READY : secs;
    const endsAt = gameNow() + s * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "ready") {
        setSecsLeft(secs);
        setPhase("open");
      } else reveal();
    }, 200);
    return () => clearInterval(t);
  }, [phase, index, secs, reveal]);

  const next = useCallback(() => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    solvedRef.current = [];
    setSolved([]);
    setMisses({});
    setSecsLeft(READY);
    setIndex((i) => i + 1);
    setPhase("ready");
  }, [index, total]);

  useEffect(() => {
    if (phase !== "reveal") return;
    const endsAt = gameNow() + AUTO_NEXT * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setNextIn(left);
      if (left === 0) {
        clearInterval(t);
        next();
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase, next]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type !== "emoji-try" || a.rid !== rid || phase !== "open" || !p) return;
      if (!players.some((x) => x.id === a.from) || solvedRef.current.some((s) => s.id === a.from)) return;
      const text = String(a.text ?? "").slice(0, 80);
      if (!text.trim()) return;
      if (matches(text, p.answers)) {
        const pts = emojiPoints(solvedRef.current.length);
        const ns = [...solvedRef.current, { id: a.from, pts }];
        solvedRef.current = ns;
        setSolved(ns);
        setScores((old) => ({ ...old, [a.from]: (old[a.from] ?? 0) + pts }));
        sfx.pop();
        if (presentRef.current.every((id) => ns.some((s) => s.id === id))) reveal();
      } else {
        setMisses((m) => ({ ...m, [a.from]: (m[a.from] ?? 0) + 1 }));
      }
    });
    return () => onAction(null);
  }, [onAction, rid, phase, p, players, reveal]);

  const half = phase === "open" && secsLeft <= secs / 2;
  useEffect(() => {
    publish({
      kind: "emoji",
      phase,
      rid,
      index,
      total,
      secsLeft,
      players,
      puzzle:
        p && phase !== "ready"
          ? { emoji: p.emoji, category: EMOJI_CATS[p.cat], shape: answerShape(p.answers[0]), first: half || phase === "reveal" ? [...p.answers[0]][0] : null }
          : null,
      solved,
      misses,
      answer: phase === "reveal" || phase === "over" ? (p?.answers[0] ?? null) : null,
      scores,
    });
  }, [publish, phase, rid, index, total, secsLeft, players, p, half, solved, misses, scores]);

  const finishGame = () => {
    const ranked = players.map((x) => ({ ...x, team: "a" as const, score: scores[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    finish({
      kind: "emoji",
      headline: best?.score ? `👑 ${best.emoji} ${best.name} ملك الإيموجي` : undefined,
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
        لغز {ar(Math.min(index + 1, total))} من {ar(total)}
      </span>
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        ننهيها ⏹️
      </button>
    </span>
  );

  if (!p) {
    return (
      <HostShell title={TITLE} code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Dallool mood="sad" className="h-[180px] w-[150px]" />
          <h1 className="font-display text-4xl">ما فيه ألغاز لهالفئة 😅</h1>
        </div>
      </HostShell>
    );
  }

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`لغز ${ar(index + 1)}`} sub={EMOJI_CATS[p.cat]} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="think" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">جهّزوا أصابعكم ✍️</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {(phase === "open" || phase === "reveal") && (
        <div className="anim-in grid min-h-0 flex-1 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col items-center justify-center gap-6 rounded-[32px] bg-white p-6 text-center">
            <span className="rounded-full bg-sand px-4 py-1.5 text-xl font-medium">{EMOJI_CATS[p.cat]}</span>
            <div className="max-w-full break-words leading-tight" dir="ltr" style={{ fontSize: `min(140px, ${Math.floor(40 / emojiCount(p.emoji))}vw)` }}>
              {p.emoji}
            </div>
            {phase === "open" ? (
              <>
                <p className="font-display text-[clamp(26px,3vw,44px)] tracking-widest opacity-70" aria-label="شكل الجواب">
                  {answerShape(p.answers[0])}
                </p>
                <p className="min-h-9 text-2xl">{half ? `تلميح: يبدأ بحرف «${[...p.answers[0]][0]}»` : "اكتبوا الجواب بجوالاتكم 📱"}</p>
              </>
            ) : (
              <p className="pop-in rounded-[22px] bg-saffron px-8 py-3 font-display text-[clamp(30px,3.4vw,54px)] leading-snug">{p.answers[0]}</p>
            )}
          </div>
          <div className="flex min-h-0 flex-col gap-3">
            {phase === "open" ? (
              <span className={`self-center rounded-full px-6 py-2 font-display text-4xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
                ⏱️ {ar(secsLeft)}
              </span>
            ) : (
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={next}
                  className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                >
                  {index + 1 >= total ? "النتيجة 🏆" : "اللغز الجاي ←"}
                </button>
                <span className="text-[14px] opacity-70">يكمل لحاله بعد {ar(nextIn)}</span>
              </div>
            )}
            <div className="flex min-h-0 flex-col gap-2 overflow-auto">
              {solved.map((s, i) => (
                <div key={s.id} className="pop-in flex items-center justify-between rounded-[18px] bg-mint px-4 py-2.5 text-xl">
                  <span className="font-medium">
                    {["🥇", "🥈", "🥉"][i] ?? "✅"} {nameOf(s.id)}
                  </span>
                  <span className="font-display text-2xl" dir="ltr">
                    +{ar(s.pts)}
                  </span>
                </div>
              ))}
              {players
                .filter((x) => !solved.some((s) => s.id === x.id))
                .map((x) => (
                  <div key={x.id} className="flex items-center justify-between rounded-[18px] bg-white px-4 py-2.5 text-xl opacity-70">
                    <span>
                      {x.emoji} {x.name}
                    </span>
                    <span className="text-lg">{misses[x.id] ? `${ar(misses[x.id])} محاولة` : phase === "open" ? "🤔" : "😅"}</span>
                  </div>
                ))}
            </div>
            {phase === "open" && (
              <button type="button" onClick={reveal} className="self-center rounded-full bg-white px-5 py-2 font-medium">
                اكشف الحين
              </button>
            )}
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين ملك الإيموجي؟ 👑</h1>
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
          <button
            type="button"
            onClick={finishGame}
            className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
          >
            النتيجة 🏆
          </button>
        </div>
      )}
    </HostShell>
  );
}
