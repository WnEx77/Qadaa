"use client";

import { fmtClock } from "@/lib/room";
import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import {
  type MafiaRole,
  type MafiaState,
  type PlayerAction,
  ar,
} from "@/lib/room";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";

export const ROLE_INFO: Record<
  MafiaRole,
  { name: string; emoji: string; bg: string }
> = {
  mafia: { name: "مافيا", emoji: "🔪", bg: "bg-shemagh text-white" },
  doctor: { name: "الطبيب", emoji: "🩺", bg: "bg-mint" },
  detective: { name: "المحقق", emoji: "🔎", bg: "bg-saffron" },
  citizen: { name: "مواطن", emoji: "🙂", bg: "bg-white" },
};

type Player = { id: string; name: string; emoji: string };

/** توزيع الأدوار: مافيا واحد لكل ٣ تقريباً، وطبيب ومحقق، والباقي مواطنين */
function dealRoles(
  ps: Player[],
  withDoctor: boolean,
  withDetective: boolean,
): Record<string, MafiaRole> {
  const n = ps.length;
  const mafia = n >= 10 ? 3 : n >= 7 ? 2 : 1;
  const special: MafiaRole[] = [
    ...(withDoctor ? ["doctor" as MafiaRole] : []),
    ...(withDetective ? ["detective" as MafiaRole] : []),
  ];
  const deck: MafiaRole[] = [
    ...Array<MafiaRole>(mafia).fill("mafia"),
    ...special,
    ...Array<MafiaRole>(Math.max(0, n - mafia - special.length)).fill(
      "citizen",
    ),
  ]
    .slice(0, n)
    .sort(() => Math.random() - 0.5);
  return Object.fromEntries(ps.map((p, i) => [p.id, deck[i]]));
}

type Core = {
  phase: MafiaState["phase"];
  round: number;
  alive: string[];
  readyIds: string[];
  night: {
    mafia: Record<string, string>;
    doctor: string | null;
    detective: string | null;
  };
  news: MafiaState["news"];
  votes: Record<string, string>;
  tally: Record<string, number> | null;
  eliminated: MafiaState["eliminated"];
  winner: MafiaState["winner"];
  /** مين حقق معه المحقق بكل ليلة */
  checked: { round: number; target: string }[];
};

export default function MafiaHost({
  ctx,
  code,
  options,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
}) {
  const [{ DAY_SECONDS, REVEAL_ROLE, WITH_DOCTOR, WITH_DETECTIVE }] = useState(
    () => ({
      DAY_SECONDS: opt("mafia", options, "seconds"),
      REVEAL_ROLE: opt("mafia", options, "reveal") === 1,
      WITH_DOCTOR: opt("mafia", options, "doctor") === 1,
      WITH_DETECTIVE: opt("mafia", options, "detective") === 1,
    }),
  );
  const { onAction, publish, sendPrivate, finish } = ctx;
  // اللاعبين وقت بداية اللعبة: اللي يدخل بعدها يتفرج بس
  const [players] = useState<Player[]>(() =>
    ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
  );
  const [roles] = useState(() =>
    dealRoles(players, WITH_DOCTOR, WITH_DETECTIVE),
  );
  const [gameId] = useState(() => Math.random().toString(36).slice(2, 8));
  const [core, setCore] = useState<Core>({
    phase: "roles",
    round: 1,
    alive: players.map((p) => p.id),
    readyIds: [],
    night: { mafia: {}, doctor: null, detective: null },
    news: null,
    votes: {},
    tally: null,
    eliminated: null,
    winner: null,
    checked: [],
  });
  const [secsLeft, setSecsLeft] = useState(DAY_SECONDS);
  const dayEndsAt = useRef(0);

  const name = (id: string | null) => {
    const p = players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "";
  };
  const mafiaNames = players
    .filter((p) => roles[p.id] === "mafia")
    .map((p) => `${p.emoji} ${p.name}`);

  // نرسل لكل واحد دوره (والمحقق ياخذ نتايج تحقيقه معه)
  const checks = core.checked.map((c) => ({
    round: c.round,
    name: name(c.target),
    isMafia: roles[c.target] === "mafia",
  }));
  const checksKey = core.checked.length;
  useEffect(() => {
    for (const p of players) {
      const role = roles[p.id];
      sendPrivate(p.id, {
        kind: "mafia-role",
        gameId,
        role,
        mates:
          role === "mafia"
            ? mafiaNames.filter((n) => n !== `${p.emoji} ${p.name}`)
            : [],
        checks: role === "detective" ? checks : [],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, roles, gameId, sendPrivate, checksKey]);

  const aliveWith = (alive: string[], role: MafiaRole) =>
    alive.filter((id) => roles[id] === role);
  const nightNeeded = (alive: string[]) =>
    aliveWith(alive, "mafia").length +
    (aliveWith(alive, "doctor").length ? 1 : 0) +
    (aliveWith(alive, "detective").length ? 1 : 0);
  const nightDone = (c: Core) =>
    Object.keys(c.night.mafia).length +
    (c.night.doctor ? 1 : 0) +
    (c.night.detective ? 1 : 0);

  const checkWinner = (alive: string[]): MafiaState["winner"] => {
    const m = aliveWith(alive, "mafia").length;
    if (m === 0) return "town";
    if (m >= alive.length - m) return "mafia";
    return null;
  };

  /** نهاية الليل: نحسب مين انقتل، والطبيب يمكن ينقذه، والمحقق ياخذ نتيجته */
  const resolveNight = useCallback(
    (c: Core): Core => {
      const counts: Record<string, number> = {};
      for (const t of Object.values(c.night.mafia))
        counts[t] = (counts[t] ?? 0) + 1;
      const top = Math.max(0, ...Object.values(counts));
      const targets = Object.keys(counts).filter((k) => counts[k] === top);
      const target = targets.length
        ? targets[Math.floor(Math.random() * targets.length)]
        : null;
      const saved = !!target && c.night.doctor === target;
      const killed = target && !saved ? target : null;
      const alive = killed ? c.alive.filter((id) => id !== killed) : c.alive;
      const winner = checkWinner(alive);
      dayEndsAt.current = gameNow() + DAY_SECONDS * 1000;
      return {
        ...c,
        alive,
        news: { killed, saved },
        phase: winner ? "over" : "day",
        winner,
        votes: {},
        tally: null,
        eliminated: null,
        checked: c.night.detective
          ? [...c.checked, { round: c.round, target: c.night.detective }]
          : c.checked,
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roles],
  );

  /** نهاية التصويت: الأكثر أصوات يطلع، والتعادل ما يطلّع أحد */
  const resolveVote = (c: Core): Core => {
    const tally: Record<string, number> = {};
    for (const t of Object.values(c.votes)) tally[t] = (tally[t] ?? 0) + 1;
    const top = Math.max(0, ...Object.values(tally));
    const leaders = Object.keys(tally).filter((k) => tally[k] === top);
    const out =
      leaders.length === 1 && leaders[0] !== "skip" ? leaders[0] : null;
    const alive = out ? c.alive.filter((id) => id !== out) : c.alive;
    const winner = checkWinner(alive);
    return {
      ...c,
      alive,
      tally,
      eliminated: out ? { id: out, role: roles[out] } : null,
      phase: winner ? "over" : "verdict",
      winner,
    };
  };

  const coreRef = useRef(core);
  useEffect(() => {
    coreRef.current = core;
  });

  useEffect(() => {
    onAction((a: PlayerAction) => {
      setCore((c) => {
        if (!c.alive.includes(a.from) && a.type !== "ready") return c;
        if (
          a.type === "ready" &&
          c.phase === "roles" &&
          !c.readyIds.includes(a.from)
        ) {
          return { ...c, readyIds: [...c.readyIds, a.from] };
        }
        if (
          a.type === "mafia-night" &&
          c.phase === "night" &&
          a.round === c.round
        ) {
          const role = roles[a.from];
          if (!c.alive.includes(a.target)) return c;
          let night = c.night;
          if (role === "mafia" && roles[a.target] !== "mafia")
            night = { ...night, mafia: { ...night.mafia, [a.from]: a.target } };
          else if (role === "doctor") night = { ...night, doctor: a.target };
          else if (role === "detective" && a.target !== a.from)
            night = { ...night, detective: a.target };
          else return c;
          const next = { ...c, night };
          return nightDone(next) >= nightNeeded(c.alive)
            ? resolveNight(next)
            : next;
        }
        if (
          a.type === "vote" &&
          c.phase === "vote" &&
          (a.target === "skip" || c.alive.includes(a.target))
        ) {
          const next = { ...c, votes: { ...c.votes, [a.from]: a.target } };
          return Object.keys(next.votes).length >= c.alive.length
            ? resolveVote(next)
            : next;
        }
        return c;
      });
    });
    return () => onAction(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onAction, resolveNight]);

  useEffect(() => {
    if (core.phase === "night") sfx.night();
    if (core.phase === "verdict") sfx.pop();
    if (core.phase === "over") sfx.win();
  }, [core.phase]);

  // مؤقت النقاش بالنهار
  useEffect(() => {
    if (core.phase !== "day") return;
    const t = setInterval(() => {
      const left = Math.max(
        0,
        Math.ceil((dayEndsAt.current - gameNow()) / 1000),
      );
      setSecsLeft(left);
      if (left <= 0)
        setCore((c) => (c.phase === "day" ? { ...c, phase: "vote" } : c));
    }, 500);
    return () => clearInterval(t);
  }, [core.phase]);

  const startNight = () =>
    setCore((c) => ({
      ...c,
      phase: "night",
      round: c.phase === "roles" ? c.round : c.round + 1,
      night: { mafia: {}, doctor: null, detective: null },
      news: null,
      eliminated: null,
      tally: null,
      votes: {},
    }));

  useEffect(() => {
    publish({
      kind: "mafia",
      phase: core.phase,
      gameId,
      round: core.round,
      players,
      alive: core.alive,
      readyIds: core.readyIds,
      nightDone: nightDone(core),
      nightNeeded: nightNeeded(core.alive),
      news: core.news,
      secsLeft,
      votedIds: Object.keys(core.votes),
      tally: core.tally,
      eliminated:
        core.eliminated && !REVEAL_ROLE
          ? { id: core.eliminated.id, role: null }
          : core.eliminated,
      winner: core.winner,
      roles: core.phase === "over" ? roles : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, core, secsLeft, players, gameId]);

  const finishGame = () => {
    const w = core.winner;
    const won = (id: string) =>
      w === "mafia"
        ? roles[id] === "mafia"
        : w === "town"
          ? roles[id] !== "mafia"
          : false;
    finish({
      kind: "mafia",
      solo: true,
      headline:
        w === "mafia"
          ? "المافيا فازت! 🔪"
          : w === "town"
            ? "أهل البلد كشفوا المافيا! 🎉"
            : "انتهت اللعبة",
      teamScores: { a: 0, b: 0 },
      players: [...players]
        .sort((x, y) => Number(won(y.id)) - Number(won(x.id)))
        .map((p) => ({
          id: p.id,
          name: `${p.name} – ${ROLE_INFO[roles[p.id]].emoji} ${ROLE_INFO[roles[p.id]].name}`,
          emoji: p.emoji,
          team: "a",
          score: won(p.id) ? 1 : 0,
        })),
    });
  };

  const night = core.phase === "night";
  const aliveCount = core.alive.length;

  return (
    <div
      className={
        night
          ? "bg-[#1c1230] text-paper transition-colors duration-700"
          : "transition-colors duration-700"
      }
    >
      <HostShell
        title="🎭 المافيا"
        code={code}
        right={
          <span className="flex items-center gap-2">
            <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium text-coffee">
              {core.phase === "roles"
                ? "توزيع الأدوار"
                : core.phase === "night"
                  ? `🌙 الليلة ${ar(core.round)}`
                  : `☀️ اليوم ${ar(core.round)}`}{" "}
              – 👥 {ar(aliveCount)} عايشين
            </span>
            <button
              type="button"
              onClick={() => confirmEnd(finishGame)()}
              className="rounded-full bg-white px-4 py-2 text-[15px] font-medium text-coffee transition hover:bg-sand"
            >
              ننهيها ⏹️
            </button>
          </span>
        }
      >
        {core.phase === "night" && (
          <RoundSplash
            key={`n${core.round}`}
            text={`🌙 الليلة ${ar(core.round)}`}
            sub="الكل يغمّض عيونه"
          />
        )}
        {core.phase === "day" && (
          <RoundSplash key={`d${core.round}`} text="☀️ صباح الخير" />
        )}

        <div
          key={core.phase + core.round}
          className="anim-in flex flex-1 flex-wrap items-center justify-center gap-10"
        >
          <div className="flex flex-col items-center gap-2">
            <Dallool
              mood={
                core.phase === "night"
                  ? "think"
                  : core.phase === "day" && core.news?.killed
                    ? "sad"
                    : "wow"
              }
              className="h-[260px] w-[220px]"
            />
          </div>

          <div className="flex min-w-[340px] max-w-[640px] flex-1 flex-col gap-4">
            {core.phase === "roles" && (
              <>
                <h1 className="font-display text-6xl">
                  كل واحد يشوف دوره بجواله 🤫
                </h1>
                <p className="text-2xl">
                  لا أحد يوري جواله لأحد! لما تشوف دورك اضغط «شفت دوري».
                </p>
                <div className="flex flex-wrap gap-2 text-3xl">
                  {players.map((p) => (
                    <span
                      key={p.id}
                      className={
                        core.readyIds.includes(p.id)
                          ? ""
                          : "opacity-30 grayscale"
                      }
                      title={p.name}
                    >
                      {p.emoji}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={startNight}
                  className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                >
                  {core.readyIds.length >= players.length
                    ? "يلا الليل 🌙"
                    : `يلا الليل 🌙 (${ar(core.readyIds.length)}/${ar(players.length)})`}
                </button>
              </>
            )}

            {core.phase === "night" && (
              <>
                <h1 className="font-display text-6xl">🌙 البلد نايمة…</h1>
                <p className="text-2xl leading-relaxed">
                  المافيا تختار ضحيتها
                  {WITH_DOCTOR && "، والطبيب يختار مين ينقذ"}
                  {WITH_DETECTIVE && "، والمحقق يحقق مع واحد"}. كلها من الجوالات
                  وبصمت 🤫
                </p>
                <span className="self-start rounded-full bg-white/15 px-5 py-2 text-xl">
                  خلّصوا {ar(nightDone(core))} من {ar(nightNeeded(core.alive))}
                </span>
              </>
            )}

            {core.phase === "day" && (
              <>
                <h1 className="font-display text-5xl leading-snug">
                  {core.news?.killed
                    ? `☀️ صحينا ولقينا ${name(core.news.killed)} مقتول 😱`
                    : core.news?.saved
                      ? "☀️ المافيا هجمت، بس الطبيب أنقذ الضحية! 🩺"
                      : "☀️ ليلة هادية، ما انقتل أحد"}
                </h1>
                <p className="text-2xl">تناقشوا: مين تشكّون فيه؟ 🧐</p>
                <span
                  className={`self-start rounded-[20px] px-5 py-2 font-display text-5xl text-white ${secsLeft <= 15 ? "bg-shemagh" : "bg-coffee"}`}
                >
                  ⏱️ {fmtClock(secsLeft)}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCore((c) => ({ ...c, phase: "vote" }))}
                    className="rounded-[18px] bg-shemagh px-6 py-3 font-display text-2xl text-white"
                  >
                    يلا نصوّت 🗳️
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dayEndsAt.current += 30_000;
                    }}
                    className="rounded-[18px] bg-white px-5 py-3 font-medium"
                  >
                    +٣٠ ثانية
                  </button>
                </div>
              </>
            )}

            {core.phase === "vote" && (
              <>
                <h1 className="font-display text-6xl">🗳️ صوّتوا من جوالاتكم</h1>
                <p className="text-2xl">مين تبون تطلّعون من البلد؟</p>
                <div className="flex flex-wrap gap-2 text-3xl">
                  {core.alive.map((id) => (
                    <span
                      key={id}
                      className={core.votes[id] ? "" : "opacity-30 grayscale"}
                      title={name(id)}
                    >
                      {players.find((p) => p.id === id)?.emoji}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setCore((c) => resolveVote(c))}
                  className="self-start rounded-full bg-white px-5 py-2.5 font-medium text-coffee"
                >
                  اكشف النتيجة الحين
                </button>
              </>
            )}

            {core.phase === "verdict" && (
              <>
                <h1 className="font-display text-5xl leading-snug">
                  {core.eliminated
                    ? REVEAL_ROLE && core.eliminated.role
                      ? `البلد طلّعت ${name(core.eliminated.id)}… وكان ${ROLE_INFO[core.eliminated.role].emoji} ${ROLE_INFO[core.eliminated.role].name}!`
                      : `البلد طلّعت ${name(core.eliminated.id)}… ودوره يبقى سر 🤫`
                    : "ما اتفقتوا! ما طلع أحد 🤷"}
                </h1>
                {core.tally && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(core.tally)
                      .sort((a, b) => b[1] - a[1])
                      .map(([id, n]) => (
                        <span
                          key={id}
                          className="rounded-full bg-white px-4 py-1.5 text-lg"
                        >
                          {id === "skip" ? "⏭️ ولا أحد" : name(id)} – {ar(n)}
                        </span>
                      ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={startNight}
                  className="self-start rounded-[18px] bg-coffee px-8 py-3 font-display text-3xl text-paper"
                >
                  🌙 الليلة الجاية
                </button>
              </>
            )}

            {core.phase === "over" && (
              <>
                <h1 className="font-display text-6xl">
                  {core.winner === "mafia"
                    ? "🔪 المافيا فازت!"
                    : "🎉 البلد نظفت من المافيا!"}
                </h1>
                <div className="flex flex-wrap gap-2">
                  {players.map((p) => (
                    <span
                      key={p.id}
                      className={`rounded-2xl px-4 py-2 text-xl ${ROLE_INFO[roles[p.id]].bg}`}
                    >
                      {p.emoji} {p.name} – {ROLE_INFO[roles[p.id]].emoji}{" "}
                      {ROLE_INFO[roles[p.id]].name}
                      {!core.alive.includes(p.id) && " 👻"}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={finishGame}
                  className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
                >
                  النتيجة 🏆
                </button>
              </>
            )}
          </div>
        </div>

        {core.phase !== "roles" && core.phase !== "over" && (
          <footer className="flex flex-wrap gap-2">
            {players.map((p) => (
              <span
                key={p.id}
                className={`rounded-2xl px-3 py-1.5 text-lg ${core.alive.includes(p.id) ? "bg-white text-coffee" : "bg-white/20 line-through opacity-60"}`}
              >
                {p.emoji} {p.name}
                {!core.alive.includes(p.id) && " 👻"}
              </span>
            ))}
          </footer>
        )}
      </HostShell>
    </div>
  );
}
