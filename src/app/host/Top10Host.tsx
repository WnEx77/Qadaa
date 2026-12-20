"use client";

import { gameNow } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import {
  type PlayerAction,
  type TeamId,
  type Top10State,
  ar,
  otherTeam,
} from "@/lib/room";
import {
  type Top10List,
  closeness,
  matchGuess,
  pickLists,
  slotPoints,
} from "@/lib/top10";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";

/** لو تكررت المحاولات الغلط هالكثر ورا بعض، تنتهي الجولة */
const MAX_MISSES = 8;

type Core = {
  round: number;
  revealed: (TeamId | null)[];
  turn: TeamId;
  scores: Record<TeamId, number>;
  byPlayer: Record<string, number>;
  last: Top10State["last"];
  misses: number;
  phase: Top10State["phase"];
  seq: number;
};

const startCore = (
  round: number,
  size: number,
  turn: TeamId,
  prev?: Core,
): Core => ({
  round,
  revealed: Array(size).fill(null),
  turn,
  scores: prev?.scores ?? { a: 0, b: 0 },
  byPlayer: prev?.byPlayer ?? {},
  last: null,
  misses: 0,
  phase: "guess",
  seq: (prev?.seq ?? 0) + 1,
});

export default function Top10Host({
  ctx,
  code,
  options,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
}) {
  const [{ ROUNDS, TURN_MS }] = useState(() => ({
    ROUNDS: opt("top10", options, "rounds"),
    TURN_MS: opt("top10", options, "seconds") * 1000,
  }));
  const { players, teams, onAction, publish, finish, screenOnly } = ctx;
  const [typed, setTyped] = useState("");
  const [lists] = useState<Top10List[]>(() => pickLists(ROUNDS));
  const [core, setCore] = useState<Core>(() =>
    startCore(0, lists[0].answers.length, "a"),
  );
  const [secsLeft, setSecsLeft] = useState(TURN_MS / 1000);
  const endsAt = useRef(0);

  const list = lists[core.round];
  const size = list.answers.length;
  const points = list.answers.map((_, i) => slotPoints(i, size));

  // الفرق اللي فيها لاعبين: لو فريق فاضي، الدور يبقى عند الثاني
  const activeTeams = screenOnly
    ? (["a", "b"] as TeamId[])
    : (["a", "b"] as TeamId[]).filter((t) => players.some((p) => p.team === t));
  const activeRef = useRef(activeTeams);
  const playersRef = useRef(players);
  useEffect(() => {
    activeRef.current = activeTeams;
    playersRef.current = players;
  });
  const passTurn = (t: TeamId): TeamId => {
    const act = activeRef.current;
    if (act.length === 1) return act[0];
    return otherTeam(t);
  };

  const teamName = (t: TeamId) => {
    const x = teams.find((y) => y.id === t)!;
    return `${x.emoji} ${x.name}`;
  };

  /** تخمين من جوال، أو من الشاشة (from = "screen") في وضع الشاشة بس */
  const applyGuess = useCallback(
    (c: Core, text: string, from: string): Core => {
      if (c.phase !== "guess") return c;
      const t = teams.find((x) => x.id === c.turn)!;
      const player = playersRef.current.find((p) => p.id === from);
      const who =
        from === "screen"
          ? `${t.emoji} ${t.name}`
          : player && player.team === c.turn
            ? `${player.emoji} ${player.name}`
            : null;
      if (!who) return c;
      const clean = text.trim().slice(0, 40);
      if (!clean) return c;
      const slot = matchGuess(clean, list.answers);
      const base = { text: clean, team: c.turn, name: who };
      if (slot >= 0 && c.revealed[slot] === null) {
        const revealed = [...c.revealed];
        revealed[slot] = c.turn;
        const p = slotPoints(slot, size);
        const done = revealed.every((r) => r !== null);
        return {
          ...c,
          revealed,
          scores: { ...c.scores, [c.turn]: c.scores[c.turn] + p },
          byPlayer: { ...c.byPlayer, [from]: (c.byPlayer[from] ?? 0) + p },
          last: { ...base, slot },
          misses: 0,
          turn: passTurn(c.turn),
          phase: done ? "roundEnd" : "guess",
          seq: c.seq + 1,
        };
      }
      const misses = c.misses + 1;
      return {
        ...c,
        last: { ...base, slot: -1, dup: slot >= 0 },
        misses,
        turn: passTurn(c.turn),
        phase: misses >= MAX_MISSES ? "roundEnd" : "guess",
        seq: c.seq + 1,
      };
    },
    [list, size, teams],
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

  // كل ما تغيّر الدور، المؤقت يبدأ من جديد
  useEffect(() => {
    endsAt.current = gameNow() + TURN_MS;
  }, [core.seq, TURN_MS]);

  // المؤقت: لو خلص الوقت، الدور يروح للفريق الثاني
  useEffect(() => {
    if (core.phase !== "guess") return;
    const t = setInterval(() => {
      const left = endsAt.current - gameNow();
      setSecsLeft(Math.max(0, Math.ceil(left / 1000)));
      if (left <= 0) {
        endsAt.current = gameNow() + TURN_MS;
        setCore((c) => {
          if (c.phase !== "guess") return c;
          const misses = c.misses + 1;
          return {
            ...c,
            last: { text: "", team: c.turn, name: "", slot: -1, timeout: true },
            misses,
            turn: passTurn(c.turn),
            phase: misses >= MAX_MISSES ? "roundEnd" : "guess",
            seq: c.seq + 1,
          };
        });
      }
    }, 250);
    return () => clearInterval(t);
  }, [core.phase, TURN_MS]);

  // نرسل الحالة للجوالات
  useEffect(() => {
    publish({
      kind: "top10",
      phase: core.phase,
      round: core.round,
      totalRounds: lists.length,
      listId: list.id,
      title: list.title,
      slots: list.answers.map((a, i) =>
        core.revealed[i]
          ? { text: a[0], team: core.revealed[i]! }
          : core.phase === "roundEnd"
            ? { text: a[0], team: "none" }
            : null,
      ),
      points,
      turn: core.turn,
      // من المؤقت مباشرة، عشان أول رسالة بعد تغيّر الدور ما تطلع بالرقم القديم
      secsLeft:
        core.phase === "guess"
          ? Math.max(0, Math.ceil((endsAt.current - gameNow()) / 1000))
          : 0,
      scores: core.scores,
      last: core.last,
      seq: core.seq,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, core, secsLeft, list]);

  const endGame = (c: Core) => {
    const ps = playersRef.current
      .map((p) => ({
        name: p.name,
        emoji: p.emoji,
        team: p.team,
        score: c.byPlayer[p.id] ?? 0,
      }))
      .sort((x, y) => y.score - x.score);
    finish({ kind: "top10", teamScores: c.scores, players: ps });
  };

  const nextRound = () => {
    if (core.round + 1 >= lists.length) return endGame(core);
    const r = core.round + 1;
    const first: TeamId =
      activeRef.current.length === 1
        ? activeRef.current[0]
        : r % 2 === 0
          ? "a"
          : "b";
    setCore(startCore(r, lists[r].answers.length, first, core));
  };

  /** «احسبها صح»: آخر تخمين انحسب غلط بس هو صح، نعطيه أقرب خانة مخفية */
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
      revealed[best] = l.team;
      const p = slotPoints(best, size);
      const from = playersRef.current.find(
        (x) => `${x.emoji} ${x.name}` === l.name,
      )?.id;
      return {
        ...c,
        revealed,
        scores: { ...c.scores, [l.team]: c.scores[l.team] + p },
        byPlayer: from
          ? { ...c.byPlayer, [from]: (c.byPlayer[from] ?? 0) + p }
          : c.byPlayer,
        last: { ...l, slot: best },
        misses: 0,
        phase: revealed.every((r) => r !== null) ? "roundEnd" : c.phase,
        seq: c.seq + 1,
      };
    });
  };

  const skipTurn = () =>
    setCore((c) =>
      c.phase === "guess"
        ? { ...c, turn: passTurn(c.turn), last: null, seq: c.seq + 1 }
        : c,
    );
  const revealRest = () =>
    setCore((c) => ({ ...c, phase: "roundEnd", seq: c.seq + 1 }));

  const last = core.last;
  const half = Math.ceil(size / 2);
  const columns = [
    list.answers.slice(0, half).map((a, i) => i),
    list.answers.slice(half).map((a, i) => i + half),
  ];
  const mood =
    core.phase === "roundEnd"
      ? "wow"
      : last?.slot !== undefined && last.slot >= 0
        ? "happy"
        : last
          ? "sad"
          : "think";

  return (
    <HostShell
      title="🔟 توب ١٠"
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            جولة {ar(core.round + 1)} من {ar(lists.length)}
          </span>
          <button
            type="button"
            onClick={() => endGame(core)}
            className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand"
          >
            إنهاء
          </button>
        </span>
      }
    >
      <RoundSplash
        key={`splash${core.round}`}
        text={`الجولة ${ar(core.round + 1)}`}
        sub={list.title}
      />
      <div
        key={`head${core.round}`}
        className="anim-in flex flex-wrap items-center justify-between gap-4"
      >
        <h1 className="font-display text-5xl leading-tight md:text-6xl">
          {list.title}
        </h1>
        <div className="flex gap-3">
          {(["a", "b"] as TeamId[]).map((t) => (
            <div
              key={t}
              className={`flex items-center gap-3 rounded-[22px] px-5 py-2 ${t === "a" ? "-rotate-1 bg-saffron" : "rotate-1 bg-mint"} ${core.turn === t && core.phase === "guess" ? "ring-4 ring-coffee" : ""}`}
            >
              <span className="font-display text-3xl">{teamName(t)}</span>
              <span className="font-display text-4xl leading-none">
                {ar(core.scores[t])}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-1 flex-wrap gap-8">
        <div className="grid min-w-[340px] flex-[2_1_560px] grid-cols-1 gap-x-5 gap-y-3 md:grid-cols-2">
          {columns.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-3">
              {col.map((i) => {
                const who = core.revealed[i];
                const shown = who || core.phase === "roundEnd";
                const bg =
                  who === "a"
                    ? "bg-saffron"
                    : who === "b"
                      ? "bg-mint"
                      : shown
                        ? "bg-sand opacity-70"
                        : "bg-coffee text-paper";
                const fresh = last?.slot === i;
                return (
                  <div
                    key={`${core.round}-${i}-${shown ? 1 : 0}`}
                    className={`${shown ? "flip-in" : "pop-in"} flex min-h-[64px] items-center gap-3 rounded-[20px] px-4 transition ${bg} ${fresh ? "scale-[1.03] ring-4 ring-shemagh" : ""}`}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper font-display text-2xl text-coffee">
                      {ar(i + 1)}
                    </span>
                    <span className="flex-1 font-display text-3xl">
                      {shown ? list.answers[i][0] : "؟ ؟ ؟"}
                    </span>
                    {who && (
                      <span className="text-2xl">
                        {teams.find((t) => t.id === who)?.emoji}
                      </span>
                    )}
                    <span className="rounded-full bg-paper/80 px-3 py-0.5 text-lg font-bold text-coffee">
                      {ar(points[i])}
                    </span>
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
              <span
                className={`rounded-[22px] px-6 py-3 font-display text-4xl ${core.turn === "a" ? "bg-saffron" : "bg-mint"}`}
              >
                {teamName(core.turn)}
              </span>
              <span
                className={`flex items-center gap-2 rounded-[20px] px-5 py-2 text-white ${secsLeft <= 5 ? "bg-shemagh" : "bg-coffee"}`}
              >
                <span className="text-3xl">⏱️</span>
                <span className="font-display text-5xl leading-none">
                  {ar(secsLeft)}
                </span>
              </span>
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
                    <button
                      type="submit"
                      aria-label="أرسل الجواب"
                      disabled={!typed.trim()}
                      className="rounded-[16px] bg-coffee px-5 font-display text-2xl text-paper disabled:opacity-50"
                    >
                      ✔
                    </button>
                  </div>
                </form>
              ) : (
                <span className="text-lg">اكتبوا جوابكم من الجوال 📱</span>
              )}
            </>
          ) : (
            <span className="font-display text-4xl">
              {core.revealed.every((r) => r !== null)
                ? "كمّلتوا القائمة! 🔥"
                : "هذي القائمة كاملة 👀"}
            </span>
          )}

          <div className="flex flex-col items-center">
            {last && (
              <span className="-rotate-2 rounded-[22px_22px_22px_6px] bg-white px-5 py-3 text-xl font-medium">
                {last.timeout
                  ? `⏰ خلص وقت ${teamName(last.team)}`
                  : last.slot >= 0
                    ? `✅ ${last.name}: «${last.text}» +${ar(points[last.slot])}`
                    : last.dup
                      ? `🔁 ${last.name}: «${last.text}» انقالت قبل`
                      : `❌ ${last.name}: «${last.text}»`}
              </span>
            )}
            <Dallool mood={mood} className="h-[180px] w-[152px]" />
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {last &&
              last.slot < 0 &&
              !last.dup &&
              !last.timeout &&
              core.phase === "guess" && (
                <button
                  type="button"
                  onClick={acceptLast}
                  className="rounded-full bg-cardamom px-4 py-2 font-bold text-white"
                >
                  ✅ احسبها صح
                </button>
              )}
            {core.phase === "guess" && (
              <>
                <button
                  type="button"
                  onClick={skipTurn}
                  className="rounded-full bg-white px-4 py-2 font-medium"
                >
                  ⏭️ عدّ الدور
                </button>
                <button
                  type="button"
                  onClick={revealRest}
                  className="rounded-full bg-white px-4 py-2 font-medium"
                >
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
                {core.round + 1 >= lists.length
                  ? "النتيجة 🏆"
                  : "الجولة الجاية ←"}
              </button>
            )}
          </div>
        </aside>
      </div>
    </HostShell>
  );
}
