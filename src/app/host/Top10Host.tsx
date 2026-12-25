"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { type PlayerAction, type TeamId, type Top10Side, type Top10State, ar } from "@/lib/room";
import { LEVEL_NAMES, type Top10List, closeness, matchGuess, pickLists, slotPoints } from "@/lib/top10";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";

/** كم غلطة: في الفرق قبل ما يروح الدور، وفي الفردي قبل ما يطلع اللاعب من الجولة */
const MAX_STRIKES = 3;
/** وقت المحاولة في «كل واحد لحاله» */
const SOLO_MS = 10_000;
/** ألوان اللاعبين في «كل واحد لحاله» */
const SOLO_BG = ["bg-saffron", "bg-mint", "bg-rose", "bg-sand", "bg-[#cce3fd]", "bg-[#e4deff]", "bg-[#f7d9ca]", "bg-[#bfeee5]"];
const TEAM_BG: Record<string, string> = { a: "bg-saffron", b: "bg-mint" };

type Core = {
  round: number;
  revealed: (string | null)[];
  turn: string;
  turnNo: number;
  strikes: number;
  /** جاب الطرف الحالي شي في دوره؟ */
  hit: boolean;
  /** كم طرف (أو دور في الفردي) ورا بعض بدون ولا جواب صح */
  dry: number;
  /** الفردي: غلطات كل لاعب في الجولة (٣ ويطلع منها) */
  strikesBy: Record<string, number>;
  scores: Record<string, number>;
  byPlayer: Record<string, number>;
  last: Top10State["last"];
  phase: Top10State["phase"];
  seq: number;
};

const startCore = (round: number, size: number, turn: string, prev?: Core): Core => ({
  round,
  revealed: Array(size).fill(null),
  turn,
  turnNo: (prev?.turnNo ?? 0) + 1,
  strikes: 0,
  hit: false,
  dry: 0,
  strikesBy: {},
  scores: prev?.scores ?? {},
  byPlayer: prev?.byPlayer ?? {},
  last: null,
  phase: "guess",
  seq: (prev?.seq ?? 0) + 1,
});

/**
 * توب ١٠: قائمة على الشاشة، والدور على فريق أو لاعب.
 * يجاوب لين يغلط ٣ مرات، وبعدها الدور للي بعده. الأصعب نقاطه أكثر
 */
/** مدة لافتة الجولة (نفس .splash بالـCSS) */
const SPLASH_MS = 1700;

export default function Top10Host({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const { players, teams, onAction, publish, finish, screenOnly } = ctx;
  const [{ ROUNDS, TURN_MS, TEAMS, LEVEL }] = useState(() => ({
    ROUNDS: opt("top10", options, "rounds"),
    LEVEL: opt("top10", options, "level"),
    // الفردي: ١٠ ثواني لكل دور، والفرق حسب اختيار المضيف
    TURN_MS: screenOnly || opt("top10", options, "teams") === 1 ? opt("top10", options, "seconds") * 1000 : SOLO_MS,
    // وضع الشاشة بس ما فيه جوالات، فدايم فريقين
    TEAMS: screenOnly || opt("top10", options, "teams") === 1,
  }));
  // الأطراف ثابتة من بداية اللعبة (اللي يطلع يتخطاه الدور)
  const [sides] = useState<Top10Side[]>(() =>
    TEAMS
      ? (["a", "b"] as TeamId[])
          .filter((t) => screenOnly || players.some((p) => p.team === t))
          .map((t) => {
            const x = teams.find((y) => y.id === t)!;
            return { id: t, name: x.name, emoji: x.emoji };
          })
      : players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
  );
  const [typed, setTyped] = useState("");
  const [lists] = useState<Top10List[]>(() => pickLists(ROUNDS, LEVEL));
  const [core, setCore] = useState<Core>(() => startCore(0, lists[0].answers.length, sides[0]?.id ?? "a"));
  const [secsLeft, setSecsLeft] = useState(TURN_MS / 1000);
  const endsAt = useRef(0);

  const list = lists[core.round];
  const size = list.answers.length;
  const points = list.answers.map((_, i) => slotPoints(i, size));

  const playersRef = useRef(players);
  useEffect(() => {
    playersRef.current = players;
  });
  /** الأطراف اللي باقية (في الفردي: اللي ما طلعوا من الغرفة) */
  const liveSides = () => (TEAMS ? sides : sides.filter((s) => playersRef.current.some((p) => p.id === s.id)));
  const sideOf = (id: string) => sides.find((s) => s.id === id);
  const sideName = (id: string) => {
    const s = sideOf(id);
    return s ? `${s.emoji} ${s.name}` : "";
  };
  const bgOf = (id: string) => (TEAMS ? TEAM_BG[id] : SOLO_BG[Math.max(0, sides.findIndex((s) => s.id === id)) % SOLO_BG.length]);

  /** الدور يروح للطرف اللي بعده. لو كل الأطراف خلصت أدوارها بدون جواب صح، الجولة تخلص */
  const endTurn = useCallback(
    (c: Core, extra: Partial<Core> = {}): Core => {
      const live = liveSides();
      const dry = c.hit ? 0 : c.dry + 1;
      const order = live.length ? live : sides;
      const i = order.findIndex((s) => s.id === c.turn);
      const next = order[(i + 1) % order.length]?.id ?? c.turn;
      return {
        ...c,
        ...extra,
        turn: next,
        turnNo: c.turnNo + 1,
        strikes: 0,
        hit: false,
        dry,
        phase: dry >= order.length ? "roundEnd" : "guess",
        seq: c.seq + 1,
      };
    },
    // liveSides تقرا من ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sides],
  );

  /**
   * الفردي: الدور يروح للي بعده بعد كل محاولة (صح أو غلط أو خلص الوقت).
   * اللي غلط ٣ مرات يطلع من الجولة. الجولة تخلص لو طلع الكل، أو لفّ الدور مرتين والكل ساكت (خلص وقتهم)
   */
  const passSolo = useCallback(
    (c: Core, extra: Partial<Core>, kind: "hit" | "miss" | "idle"): Core => {
      const strikesBy = extra.strikesBy ?? c.strikesBy;
      const live = liveSides().filter((x) => (strikesBy[x.id] ?? 0) < MAX_STRIKES);
      const all = liveSides();
      const i = all.findIndex((x) => x.id === c.turn);
      let next: string | null = null;
      for (let k = 1; k <= all.length; k++) {
        const cand = all[(i + k) % all.length];
        if (cand && (strikesBy[cand.id] ?? 0) < MAX_STRIKES) {
          next = cand.id;
          break;
        }
      }
      // الغلط يطلّع اللاعب بالنهاية، فنعد بس الأدوار اللي راحت بدون جواب (خلص الوقت، تكرار، تخطي)
      const dry = kind === "hit" ? 0 : kind === "idle" ? c.dry + 1 : c.dry;
      const revealed = extra.revealed ?? c.revealed;
      const over = !next || !live.length || revealed.every((r) => r !== null) || dry >= live.length * 2;
      return {
        ...c,
        ...extra,
        turn: next ?? c.turn,
        turnNo: c.turnNo + 1,
        strikes: next ? (strikesBy[next] ?? 0) : 0,
        dry,
        phase: over ? "roundEnd" : "guess",
        seq: c.seq + 1,
      };
    },
    // liveSides تقرا من ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sides],
  );

  /** غلطة (أو خلص الوقت): ٣ غلطات والدور يروح */
  const strike = useCallback(
    (c: Core, last: Top10State["last"]): Core => {
      const strikes = c.strikes + 1;
      if (strikes >= MAX_STRIKES) return endTurn(c, { last });
      return { ...c, strikes, last, seq: c.seq + 1 };
    },
    [endTurn],
  );

  /** تخمين من جوال، أو من الشاشة (from = "screen") في وضع الشاشة بس */
  const applyGuess = useCallback(
    (c: Core, text: string, from: string): Core => {
      if (c.phase !== "guess") return c;
      const player = playersRef.current.find((p) => p.id === from);
      let who: string | null = null;
      if (from === "screen") who = sideName(c.turn);
      else if (player && (TEAMS ? player.team === c.turn : player.id === c.turn)) who = `${player.emoji} ${player.name}`;
      if (!who) return c;
      const clean = text.trim().slice(0, 40);
      if (!clean) return c;
      const slot = matchGuess(clean, list.answers);
      const base = { text: clean, side: c.turn, name: who };
      if (slot >= 0 && c.revealed[slot] !== null) {
        // انقالت قبل: ما تنحسب غلطة، ويجرّب ثاني بنفس الدور (والوقت يكمل)
        const last = { ...base, slot: -1, dup: true };
        return { ...c, last, seq: c.seq + 1 };
      }
      if (slot >= 0) {
        const revealed = [...c.revealed];
        revealed[slot] = c.turn;
        const p = slotPoints(slot, size);
        const done = revealed.every((r) => r !== null);
        if (!TEAMS)
          return passSolo(
            c,
            {
              revealed,
              scores: { ...c.scores, [c.turn]: (c.scores[c.turn] ?? 0) + p },
              byPlayer: { ...c.byPlayer, [from]: (c.byPlayer[from] ?? 0) + p },
              last: { ...base, slot },
            },
            "hit",
          );
        return {
          ...c,
          revealed,
          scores: { ...c.scores, [c.turn]: (c.scores[c.turn] ?? 0) + p },
          byPlayer: { ...c.byPlayer, [from]: (c.byPlayer[from] ?? 0) + p },
          last: { ...base, slot },
          hit: true,
          dry: 0,
          phase: done ? "roundEnd" : "guess",
          seq: c.seq + 1,
        };
      }
      if (!TEAMS)
        return passSolo(c, { last: { ...base, slot: -1 }, strikesBy: { ...c.strikesBy, [c.turn]: (c.strikesBy[c.turn] ?? 0) + 1 } }, "miss");
      return strike(c, { ...base, slot: -1 });
    },
    // sideName تعتمد على sides بس
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list, size, TEAMS, strike, passSolo],
  );

  // تخمينات الجوالات
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type !== "top10" || a.listId !== list.id) return;
      setCore((c) => applyGuess(c, a.text, a.from));
    });
    return () => onAction(null);
  }, [onAction, list.id, applyGuess]);

  // صوت لكل محاولة
  const lastSlot = core.last ? core.last.slot : null;
  useEffect(() => {
    if (lastSlot === null) return;
    if (lastSlot >= 0) sfx.correct();
    else sfx.wrong();
  }, [core.seq, lastSlot]);

  // المؤقت يبدأ من جديد بس لما الدور ينتقل (الفرق: وقت الفريق كله بدوره، والجواب الصح ما يرجّعه)
  useEffect(() => {
    endsAt.current = gameNow() + TURN_MS;
  }, [core.turnNo, TURN_MS]);

  // أول الجولة تطلع لافتة «الجولة …» (١٫٦ ثانية): العدّاد ما يبدأ إلا بعد ما تختفي
  useEffect(() => {
    endsAt.current = gameNow() + TURN_MS + SPLASH_MS;
  }, [core.round, TURN_MS]);

  // المؤقت: لو خلص الوقت تنحسب غلطة
  useEffect(() => {
    if (core.phase !== "guess") return;
    const t = setInterval(() => {
      // في الفردي: لو اللي عليه الدور طلع من الغرفة، الدور يروح للي بعده
      if (!TEAMS)
        setCore((c) =>
          c.phase === "guess" && !playersRef.current.some((p) => p.id === c.turn) ? passSolo(c, { last: null }, "idle") : c,
        );
      const left = endsAt.current - gameNow();
      setSecsLeft(Math.min(TURN_MS / 1000, Math.max(0, Math.ceil(left / 1000))));
      if (left <= 0) {
        endsAt.current = gameNow() + TURN_MS;
        setCore((c) => {
          if (c.phase !== "guess") return c;
          const last = { text: "", side: c.turn, name: "", slot: -1, timeout: true };
          // خلص الوقت = الدور يروح للي بعده بدون غلطة
          return TEAMS ? endTurn(c, { last }) : passSolo(c, { last }, "idle");
        });
      }
    }, 250);
    return () => clearInterval(t);
  }, [core.phase, TURN_MS, TEAMS, endTurn, passSolo]);

  // نرسل الحالة للجوالات
  useEffect(() => {
    publish({
      kind: "top10",
      phase: core.phase,
      round: core.round,
      totalRounds: lists.length,
      listId: list.id,
      title: list.title,
      teams: TEAMS,
      sides,
      slots: list.answers.map((a, i) =>
        core.revealed[i]
          ? { text: a[0], side: core.revealed[i]! }
          : core.phase === "roundEnd"
            ? { text: a[0], side: "none" }
            : null,
      ),
      points,
      turn: core.turn,
      turnNo: core.turnNo,
      strikes: core.strikes,
      strikesBy: TEAMS ? {} : core.strikesBy,
      maxStrikes: MAX_STRIKES,
      // من المؤقت مباشرة، عشان أول رسالة بعد تغيّر الدور ما تطلع بالرقم القديم
      secsLeft: core.phase === "guess" ? Math.max(0, Math.ceil((endsAt.current - gameNow()) / 1000)) : 0,
      scores: core.scores,
      last: core.last,
      seq: core.seq,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, core, secsLeft, list]);

  const endGame = (c: Core) => {
    if (TEAMS) {
      const ps = playersRef.current
        .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team, score: c.byPlayer[p.id] ?? 0 }))
        .sort((x, y) => y.score - x.score);
      finish({ kind: "top10", teamScores: { a: c.scores.a ?? 0, b: c.scores.b ?? 0 }, players: ps });
      return;
    }
    const ranked = sides
      .map((s) => ({ id: s.id, name: s.name, emoji: s.emoji, team: "a" as TeamId, score: c.scores[s.id] ?? 0 }))
      .sort((x, y) => y.score - x.score);
    const best = ranked[0];
    finish({
      kind: "top10",
      headline: best?.score ? `👑 ${best.emoji} ${best.name} ملك القوائم (${ar(best.score)} نقطة)` : undefined,
      teamScores: { a: 0, b: 0 },
      players: ranked,
      solo: true,
    });
  };

  const nextRound = () => {
    if (core.round + 1 >= lists.length) return endGame(core);
    const r = core.round + 1;
    const live = liveSides();
    const order = live.length ? live : sides;
    setCore(startCore(r, lists[r].answers.length, order[r % order.length].id, core));
  };

  /** «احسبها صح»: آخر تخمين انحسب غلط بس هو صح، نعطيه أقرب خانة مخفية ونشيل الغلطة */
  const acceptLast = () => {
    setCore((c) => {
      const l = c.last;
      if (!l || l.slot >= 0 || l.dup || l.timeout) return c;
      let best = -1;
      let bestD = Infinity;
      list.answers.forEach((a, i) => {
        if (c.revealed[i] !== null) return;
        const d = closeness(l.text, a);
        if (d < bestD) {
          best = i;
          bestD = d;
        }
      });
      if (best < 0) return c;
      const revealed = [...c.revealed];
      revealed[best] = l.side;
      const p = slotPoints(best, size);
      const from = playersRef.current.find((x) => `${x.emoji} ${x.name}` === l.name)?.id;
      const same = l.side === c.turn;
      return {
        ...c,
        revealed,
        scores: { ...c.scores, [l.side]: (c.scores[l.side] ?? 0) + p },
        byPlayer: from ? { ...c.byPlayer, [from]: (c.byPlayer[from] ?? 0) + p } : c.byPlayer,
        last: { ...l, slot: best },
        strikes: TEAMS && same ? Math.max(0, c.strikes - 1) : c.strikes,
        strikesBy: TEAMS ? c.strikesBy : { ...c.strikesBy, [l.side]: Math.max(0, (c.strikesBy[l.side] ?? 0) - 1) },
        hit: same ? true : c.hit,
        dry: 0,
        phase: revealed.every((r) => r !== null) ? "roundEnd" : c.phase,
        seq: c.seq + 1,
      };
    });
  };

  const skipTurn = () =>
    setCore((c) => (c.phase !== "guess" ? c : TEAMS ? endTurn(c, { last: null }) : passSolo(c, { last: null }, "idle")));
  const revealRest = () => setCore((c) => ({ ...c, phase: "roundEnd", seq: c.seq + 1 }));

  const last = core.last;
  const half = Math.ceil(size / 2);
  const columns = [list.answers.slice(0, half).map((a, i) => i), list.answers.slice(half).map((a, i) => i + half)];
  const mood = core.phase === "roundEnd" ? "wow" : last?.slot !== undefined && last.slot >= 0 ? "happy" : last ? "sad" : "think";
  const board = [...sides].sort((a, b) => (core.scores[b.id] ?? 0) - (core.scores[a.id] ?? 0));

  return (
    <HostShell
      title={size === 10 ? "🔟 توب ١٠" : `🏅 توب ${ar(size)}`}
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            جولة {ar(core.round + 1)} من {ar(lists.length)}
          </span>
          <button type="button" onClick={() => confirmEnd(() => endGame(core))()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
            ننهيها ⏹️
          </button>
        </span>
      }
    >
      <RoundSplash key={`splash${core.round}`} text={`الجولة ${ar(core.round + 1)}`} sub={list.title} />
      <div key={`head${core.round}`} className="anim-in flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col items-start gap-2">
          <h1 className="font-display text-5xl leading-tight md:text-6xl">{list.title}</h1>
          <span className="rounded-full bg-white px-4 py-1 text-xl font-medium">{LEVEL_NAMES[list.level]}</span>
        </div>
        <div className="flex max-w-full flex-wrap gap-2">
          {(TEAMS ? sides : board.slice(0, 6)).map((s, i) => (
            <div
              key={s.id}
              className={`flex items-center gap-3 rounded-[22px] px-4 py-2 ${bgOf(s.id)} ${i % 2 ? "rotate-1" : "-rotate-1"} ${core.turn === s.id && core.phase === "guess" ? "ring-4 ring-coffee" : ""}`}
            >
              <span className={`font-display ${TEAMS ? "text-3xl" : "text-2xl"} ${!TEAMS && (core.strikesBy[s.id] ?? 0) >= MAX_STRIKES ? "line-through opacity-50" : ""}`}>
                {s.emoji} {s.name}
              </span>
              {!TEAMS && (core.strikesBy[s.id] ?? 0) > 0 && <span className="text-base">{"❌".repeat(core.strikesBy[s.id])}</span>}
              <span className={`font-display leading-none ${TEAMS ? "text-4xl" : "text-3xl"}`}>{ar(core.scores[s.id] ?? 0)}</span>
            </div>
          ))}
          {!TEAMS && board.length > 6 && <span className="self-center rounded-full bg-white px-3 py-1">+{ar(board.length - 6)}</span>}
        </div>
      </div>

      <div className="flex flex-1 flex-wrap gap-8">
        <div className="grid min-w-[340px] flex-[2_1_560px] grid-cols-1 gap-x-5 gap-y-3 md:grid-cols-2">
          {columns.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-3">
              {col.map((i) => {
                const who = core.revealed[i];
                const shown = who || core.phase === "roundEnd";
                const bg = who ? bgOf(who) : shown ? "bg-sand opacity-70" : "bg-coffee text-paper";
                const fresh = last?.slot === i;
                return (
                  <div
                    key={`${core.round}-${i}-${shown ? 1 : 0}`}
                    className={`${shown ? "flip-in" : "pop-in"} flex min-h-[64px] items-center gap-3 rounded-[20px] px-4 transition ${bg} ${fresh ? "scale-[1.03] ring-4 ring-shemagh" : ""}`}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper font-display text-2xl text-coffee">{ar(i + 1)}</span>
                    <span className="flex-1 font-display text-3xl">{shown ? list.answers[i][0] : "؟ ؟ ؟"}</span>
                    {who && <span className="text-2xl">{sideOf(who)?.emoji}</span>}
                    <span className="rounded-full bg-paper/80 px-3 py-0.5 text-lg font-bold text-coffee">{ar(points[i])}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <aside className="flex min-w-[280px] flex-[1_1_300px] flex-col items-center justify-center gap-4 text-center">
          {core.phase === "guess" ? (
            <>
              <span className="text-2xl">الدور على</span>
              <span className={`rounded-[22px] px-6 py-3 font-display text-4xl ${bgOf(core.turn)}`}>{sideName(core.turn)}</span>
              <div className="flex items-center gap-3">
                <span className={`flex items-center gap-2 rounded-[20px] px-5 py-2 text-white ${secsLeft <= 5 ? "bg-shemagh" : "bg-coffee"}`}>
                  <span className="text-3xl">⏱️</span>
                  <span className="font-display text-5xl leading-none">{ar(secsLeft)}</span>
                </span>
                <span className="flex gap-1 text-4xl" aria-label={`الأخطاء ${ar(core.strikes)} من ${ar(MAX_STRIKES)}`}>
                  {Array.from({ length: MAX_STRIKES }, (_, i) => (
                    <span key={i} className={i < core.strikes ? "" : "opacity-20 grayscale"}>
                      ❌
                    </span>
                  ))}
                </span>
              </div>
              {screenOnly ? (
                <form
                  className="flex w-full max-w-[340px] flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!typed.trim()) return;
                    setCore((c) => applyGuess(c, typed, "screen"));
                    setTyped("");
                  }}
                >
                  <label className="text-lg" htmlFor="top10-screen-guess">
                    قولوا جوابكم، واكتبوه هنا ⌨️
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="top10-screen-guess"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      maxLength={40}
                      autoComplete="off"
                      autoFocus
                      className="min-w-0 flex-1 rounded-[16px] bg-white px-4 py-3 text-2xl ring-2 ring-coffee/20 focus:outline-none focus:ring-coffee"
                    />
                    <button type="submit" aria-label="أرسل الجواب" disabled={!typed.trim()} className="rounded-[16px] bg-coffee px-5 font-display text-2xl text-paper disabled:opacity-50">
                      ✔
                    </button>
                  </div>
                </form>
              ) : (
                <span className="flex flex-col text-lg">
                  <span>{TEAMS ? "اكتبوا جوابكم من الجوال 📱" : "اكتب جوابك من جوالك 📱"}</span>
                  <span className="text-base opacity-75">
                    {TEAMS ? "ثلاث غلطات والدور يروح للي بعده" : "جواب واحد وبعدها الدور للي بعدك. ثلاث غلطات وتطلع من الجولة"}
                  </span>
                </span>
              )}
            </>
          ) : (
            <span className="font-display text-4xl">{core.revealed.every((r) => r !== null) ? "كمّلتوا القائمة! 🔥" : "هذي القائمة كاملة 👀"}</span>
          )}

          <div className="flex flex-col items-center">
            {last && (
              <span className="-rotate-2 rounded-[22px_22px_22px_6px] bg-white px-5 py-3 text-xl font-medium">
                {last.timeout
                  ? `⏰ خلص وقت ${sideName(last.side)}`
                  : last.slot >= 0
                    ? `✅ ${last.name}: «${last.text}» +${ar(points[last.slot])}`
                    : last.dup
                      ? `🔁 ${last.name}: «${last.text}» انقالت قبل`
                      : `❌ ${last.name}: «${last.text}»${!TEAMS && (core.strikesBy[last.side] ?? 0) >= MAX_STRIKES ? " · طلع من الجولة 👋" : ""}`}
              </span>
            )}
            <Dallool mood={mood} className="h-[180px] w-[152px]" />
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {last && last.slot < 0 && !last.dup && !last.timeout && core.phase === "guess" && (
              <button type="button" onClick={acceptLast} className="rounded-full bg-cardamom px-4 py-2 font-bold text-white">
                ✅ احسبها صح
              </button>
            )}
            {core.phase === "guess" && (
              <>
                <button type="button" onClick={skipTurn} className="rounded-full bg-white px-4 py-2 font-medium">
                  ⏭️ تخطّ الدور
                </button>
                <button type="button" onClick={revealRest} className="rounded-full bg-white px-4 py-2 font-medium">
                  👀 اكشف الباقي
                </button>
              </>
            )}
            {core.phase === "roundEnd" && (
              <button
                type="button"
                onClick={nextRound}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                {core.round + 1 >= lists.length ? "النتيجة 🏆" : "الجولة الجاية ←"}
              </button>
            )}
          </div>
        </aside>
      </div>
    </HostShell>
  );
}
