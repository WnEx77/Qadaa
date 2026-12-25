"use client";

import { clueHitsBoard } from "@/lib/codenames-clue";
import { fmtClock } from "@/lib/room";
import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { CN_STYLE, makeBoard } from "@/lib/codenames";
import { type CnColor, type CodenamesState, type PlayerAction, type TeamId, ar, otherTeam } from "@/lib/room";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";

type Core = {
  phase: CodenamesState["phase"];
  turn: TeamId;
  revealed: (CnColor | null)[];
  clue: CodenamesState["clue"];
  guessesLeft: number;
  winner: TeamId | null;
  reason: CodenamesState["reason"];
  last: CodenamesState["last"];
  turnNo: number;
};

export default function CodenamesHost({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const [turnSeconds] = useState(() => opt("codenames", options, "seconds"));
  const { players, teams, onAction, publish, sendPrivate, finish } = ctx;
  const [setup] = useState(() => {
    const start: TeamId = Math.random() < 0.5 ? "a" : "b";
    return { start, gameId: Math.random().toString(36).slice(2, 8), ...makeBoard(start) };
  });
  const { words, colors, gameId, start } = setup;
  const [core, setCore] = useState<Core>({
    phase: "clue",
    turn: start,
    revealed: Array(25).fill(null),
    clue: null,
    guessesLeft: 0,
    winner: null,
    reason: null,
    last: null,
    turnNo: 1,
  });
  // الجاسوس: نختار أول واحد بكل فريق، والمضيف يقدر يغيّره
  const [spyIndex, setSpyIndex] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const teamPlayers = (t: TeamId) => players.filter((p) => p.team === t).sort((x, y) => x.id.localeCompare(y.id));
  const spyOf = (t: TeamId) => {
    const list = teamPlayers(t);
    return list.length ? list[spyIndex[t] % list.length] : null;
  };
  const spymasters: Record<TeamId, string | null> = { a: spyOf("a")?.id ?? null, b: spyOf("b")?.id ?? null };

  const remaining = (rev: (CnColor | null)[]): Record<TeamId, number> => ({
    a: colors.filter((c, i) => c === "a" && rev[i] === null).length,
    b: colors.filter((c, i) => c === "b" && rev[i] === null).length,
  });

  const playersRef = useRef(players);
  const spyRef = useRef(spymasters);
  useEffect(() => {
    playersRef.current = players;
    spyRef.current = spymasters;
  });

  // مفتاح الألوان يوصل لجوال الجاسوسين بس، والباقين ما يوصلهم شي
  const spyKey = `${spymasters.a}|${spymasters.b}`;
  useEffect(() => {
    for (const p of players) {
      const isSpy = p.id === spymasters.a || p.id === spymasters.b;
      sendPrivate(p.id, isSpy ? { kind: "codenames-key", gameId, colors } : null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spyKey, players.length, gameId]);

  const endTurn = (c: Core): Core => ({
    ...c,
    phase: "clue",
    turn: otherTeam(c.turn),
    clue: null,
    guessesLeft: 0,
    turnNo: c.turnNo + 1,
  });

  /** كشف بطاقة: من جوال لاعب، أو من الشاشة */
  const pick = useCallback(
    (c: Core, index: number, name: string): Core => {
      if (c.phase !== "guess" || c.revealed[index] !== null) return c;
      const color = colors[index];
      const revealed = [...c.revealed];
      revealed[index] = color;
      const left = remaining(revealed);
      const next: Core = { ...c, revealed, last: { index, name, color, team: c.turn } };
      if (color === "x") return { ...next, phase: "over", winner: otherTeam(c.turn), reason: "assassin" };
      if (left.a === 0) return { ...next, phase: "over", winner: "a", reason: "cleared" };
      if (left.b === 0) return { ...next, phase: "over", winner: "b", reason: "cleared" };
      if (color !== c.turn) return endTurn(next);
      const guessesLeft = c.guessesLeft - 1;
      return guessesLeft <= 0 ? endTurn(next) : { ...next, guessesLeft };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colors],
  );

  useEffect(() => {
    onAction((a: PlayerAction) => {
      const p = playersRef.current.find((x) => x.id === a.from);
      if (!p) return;
      const spies = spyRef.current;
      if (a.type === "cn-clue") {
        setCore((c) => {
          if (c.phase !== "clue" || spies[c.turn] !== a.from) return c;
          const word = a.word.trim().slice(0, 20);
          if (!word || clueHitsBoard(word, words, c.revealed)) return c;
          const count = Math.max(0, Math.min(9, Math.round(a.count)));
          return { ...c, phase: "guess", clue: { word, count }, guessesLeft: count === 0 ? 25 : count + 1 };
        });
      } else if (a.type === "cn-pick") {
        setCore((c) => {
          if (p.team !== c.turn || spies[c.turn] === a.from) return c;
          return pick(c, a.index, `${p.emoji} ${p.name}`);
        });
      } else if (a.type === "cn-pass") {
        setCore((c) => (c.phase === "guess" && p.team === c.turn && spies[c.turn] !== a.from ? endTurn(c) : c));
      }
    });
    return () => onAction(null);
  }, [onAction, pick, words]);

  const left = remaining(core.revealed);

  // مؤقت الدور (لو المضيف اختار وقت): يبدأ مع كل دور جديد، ولو خلص ينتقل الدور
  const [secsLeft, setSecsLeft] = useState(turnSeconds);
  const turnNo = core.turnNo;
  const isOver = core.phase === "over";
  useEffect(() => {
    if (!turnSeconds || isOver) return;
    const endsAt = gameNow() + turnSeconds * 1000;
    const tick = () => {
      const s = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(s);
      if (s === 0) {
        clearInterval(t);
        sfx.wrong();
        setCore((c) => (c.phase !== "over" && c.turnNo === turnNo ? endTurn(c) : c));
      }
    };
    const t = setInterval(tick, 250);
    tick();
    return () => clearInterval(t);
     
  }, [turnNo, isOver, turnSeconds]);

  // صوت لكل بطاقة تنكشف
  const lastPick = core.last;
  useEffect(() => {
    if (!lastPick) return;
    if (lastPick.color === "x") sfx.doom();
    else if (lastPick.color === lastPick.team) sfx.correct();
    else sfx.wrong();
  }, [lastPick]);
  useEffect(() => {
    publish({
      kind: "codenames",
      phase: core.phase,
      gameId,
      words,
      revealed: core.revealed,
      turn: core.turn,
      spymasters,
      clue: core.clue,
      guessesLeft: core.guessesLeft,
      remaining: left,
      winner: core.winner,
      reason: core.reason,
      last: core.last,
      key: core.phase === "over" ? colors : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, core, spyKey]);

  const teamName = (t: TeamId) => {
    const x = teams.find((y) => y.id === t)!;
    return `${x.emoji} ${x.name}`;
  };

  const finishGame = () => {
    const w = core.winner ?? (left.a <= left.b ? "a" : "b");
    finish({
      kind: "codenames",
      headline:
        core.reason === "assassin"
          ? `${teamName(otherTeam(w))} كشفوا القاتل 💀`
          : core.reason === "cleared"
            ? `${teamName(w)} لقوا كل كلماتهم! 💡`
            : `${teamName(w)} كانوا أقرب للفوز 💡`,
      winnerTeam: w,
      // النتيجة فوز وخسارة (١–٠)، مو عدد الكلمات: اللي يكشف القاتل يخسر حتى لو لقى كلمات أكثر
      teamScores: { a: w === "a" ? 1 : 0, b: w === "b" ? 1 : 0 },
      players: playersRef.current.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team, score: 0 })),
    });
  };

  const spy = spyOf(core.turn);
  const over = core.phase === "over";

  return (
    <HostShell
      title="💡 تلميحة"
      code={code}
      right={
        <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
          ننهيها ⏹️
        </button>
      }
    >
      {!over && <RoundSplash key={`t${core.turnNo}`} text={`دور ${teamName(core.turn)}`} />}

      <div className="flex flex-wrap items-stretch gap-4">
        {(["a", "b"] as TeamId[]).map((t) => (
          <div
            key={t}
            className={`flex flex-1 items-center justify-between gap-3 rounded-[24px] px-5 py-3 ${t === "a" ? "bg-saffron" : "bg-mint"} ${core.turn === t && !over ? "ring-4 ring-coffee" : ""}`}
          >
            <div className="flex flex-col">
              <span className="font-display text-3xl">{teamName(t)}</span>
              <span className="text-[15px]">
                🕵️ الجاسوس: {spyOf(t) ? `${spyOf(t)!.emoji} ${spyOf(t)!.name}` : "ما فيه أحد"}
                {!over && teamPlayers(t).length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSpyIndex((s) => ({ ...s, [t]: s[t] + 1 }))}
                    className="ms-2 rounded-full bg-white/70 px-2 text-sm"
                  >
                    🔄 غيّره
                  </button>
                )}
              </span>
            </div>
            <span className="font-display text-5xl leading-none" title="الكلمات الباقية">
              {ar(left[t])}
            </span>
          </div>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-5 gap-3">
        {words.map((w, i) => {
          const r = core.revealed[i];
          const shownColor = r ?? (over ? colors[i] : null);
          const isLast = core.last?.index === i;
          return (
            <div
              key={`${i}-${r ?? "h"}`}
              className={`${r ? "flip-in" : ""} relative grid min-h-[78px] place-items-center rounded-[18px] px-2 text-center shadow-[0_4px_0_rgba(59,36,24,0.15)] ${shownColor ? CN_STYLE[shownColor] : "bg-white"} ${over && !r ? "opacity-60" : ""} ${isLast ? "ring-4 ring-shemagh" : ""}`}
            >
              <span className="font-display text-[clamp(20px,2.3vw,34px)] leading-tight">
                {shownColor === "x" ? "💀 " : ""}
                {w}
              </span>
            </div>
          );
        })}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4">
        {over ? (
          <>
            <span className="font-display text-4xl">
              {core.reason === "assassin" ? `💀 القاتل! ${teamName(core.winner!)} فازوا` : `🏆 ${teamName(core.winner!)} لقوا كل كلماتهم`}
            </span>
            <button
              type="button"
              onClick={finishGame}
              className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              النتيجة 🏆
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <Dallool mood={core.phase === "clue" ? "think" : "happy"} className="h-[90px] w-[76px]" />
              {core.phase === "clue" ? (
                <span className="text-2xl">
                  ⏳ ننتظر تلميح {spy ? `${spy.emoji} ${spy.name}` : "الجاسوس"} من جواله…
                </span>
              ) : (
                <span className="flex flex-wrap items-center gap-3">
                  {core.clue && (
                    <span className="rounded-[18px] bg-coffee px-5 py-2 font-display text-4xl text-paper">
                      {core.clue.word} – {core.clue.count === 0 ? "∞" : ar(core.clue.count)}
                    </span>
                  )}
                  <span className="text-xl">
                    {core.guessesLeft >= 25 ? "اختاروا من جوالاتكم" : core.guessesLeft === 1 ? "باقي محاولة وحدة" : core.guessesLeft === 2 ? "باقي محاولتين" : `باقي ${ar(core.guessesLeft)} محاولات`} 📱
                  </span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {turnSeconds > 0 && (
                <span
                  className={`rounded-full px-4 py-2 font-display text-2xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-sand"}`}
                  aria-label="الوقت الباقي للدور"
                >
                  ⏱️ {fmtClock(secsLeft)}
                </span>
              )}
              {core.phase === "clue" && (
                <button
                  type="button"
                  onClick={() => setCore((c) => ({ ...c, phase: "guess", clue: null, guessesLeft: 25 }))}
                  className="rounded-full bg-white px-4 py-2 font-medium"
                >
                  🗣️ قالها بصوته
                </button>
              )}
              {core.phase === "guess" && (
                <button type="button" onClick={() => setCore((c) => endTurn(c))} className="rounded-full bg-white px-4 py-2 font-medium">
                  ⏭️ إنهاء الدور
                </button>
              )}
            </div>
          </>
        )}
      </footer>
    </HostShell>
  );
}
