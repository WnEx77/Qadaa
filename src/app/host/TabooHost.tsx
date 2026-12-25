"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { sfx } from "@/lib/sound";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import {
  type PlayerAction,
  type PlayerMeta,
  type TabooState,
  type TeamId,
  ar,
  otherTeam,
} from "@/lib/room";
import { TABOO_CARDS } from "@/lib/words";
import { tabooCards } from "@/lib/wordbank";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";
import { type GameOptions, opt } from "@/lib/options";

type Card = (typeof TABOO_CARDS)[number] & { id: string };

/** مهلة بعد ما تطلع كلمة جديدة ما تنقبل فيها «ممنوعة» */
const FOUL_GRACE_MS = 2000;

export default function TabooHost({
  ctx,
  code,
  options,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
}) {
  const [{ DURATION_MS, TURNS_PER_TEAM, MAX_SKIPS }] = useState(() => ({
    DURATION_MS: opt("taboo", options, "seconds") * 1000,
    TURNS_PER_TEAM: opt("taboo", options, "turns"),
    MAX_SKIPS: opt("taboo", options, "skips"),
  }));
  const { players, teams, sendPrivate, onAction, publish, finish } = ctx;
  // البطاقات اللي ما انلعبت على هذا الجهاز أول
  const [deck] = useState<Card[]>(() =>
    unseenFirst("taboo", tabooCards(), (c) => c.word).map((c, i) => ({
      ...c,
      id: `c${i}`,
    })),
  );
  const deckPos = useRef(0);
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<TabooState["phase"]>("ready");
  const [scores, setScores] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const [card, setCard] = useState<Card | null>(null);
  const [history, setHistory] = useState<TabooState["history"]>([]);
  const [remaining, setRemaining] = useState(DURATION_MS);
  const endsAt = useRef(0);
  const handled = useRef(new Set<string>());

  const teamsWithPlayers = (["a", "b"] as TeamId[]).filter((t) =>
    players.some((p) => p.team === t),
  );
  const totalTurns = TURNS_PER_TEAM * Math.max(teamsWithPlayers.length, 1);
  const team: TeamId =
    teamsWithPlayers.length === 2
      ? turn % 2 === 0
        ? "a"
        : "b"
      : (teamsWithPlayers[0] ?? "a");
  const teamPlayers = players
    .filter((p) => p.team === team)
    .sort((x, y) => x.id.localeCompare(y.id));
  const describer: PlayerMeta | null = teamPlayers.length
    ? teamPlayers[
        Math.floor(turn / Math.max(teamsWithPlayers.length, 1)) %
          teamPlayers.length
      ]
    : null;
  const watchers = players.filter((p) => p.team !== team);
  const teamName = (t: TeamId) => {
    const x = teams.find((y) => y.id === t)!;
    return `${x.emoji} ${x.name}`;
  };

  const rolesRef = useRef({ describer, watchers });
  useEffect(() => {
    rolesRef.current = { describer, watchers };
  });

  const sendCard = useCallback(
    (c: Card | null) => {
      const { describer, watchers } = rolesRef.current;
      if (describer) {
        sendPrivate(
          describer.id,
          c
            ? {
                kind: "taboo-card",
                cardId: c.id,
                word: c.word,
                taboo: c.taboo,
                role: "describer",
              }
            : null,
        );
      }
      for (const w of watchers) {
        sendPrivate(
          w.id,
          c
            ? {
                kind: "taboo-card",
                cardId: c.id,
                word: c.word,
                taboo: c.taboo,
                role: "watcher",
              }
            : null,
        );
      }
    },
    [sendPrivate],
  );

  /** متى طلعت الكلمة الحالية: ضغطة «ممنوعة» بأول ثانيتين تتبع الكلمة اللي قبلها */
  const cardAt = useRef(0);
  const drawCard = useCallback(() => {
    const c = deck[deckPos.current % deck.length];
    deckPos.current++;
    markSeenIds("taboo", [c.word]);
    setCard(c);
    cardAt.current = Date.now();
    sendCard(c);
  }, [deck, sendCard]);

  const startTurn = useCallback(() => {
    if (phase !== "ready") return;
    setHistory([]);
    endsAt.current = gameNow() + DURATION_MS;
    setRemaining(DURATION_MS);
    setPhase("play");
    drawCard();
  }, [phase, drawCard, DURATION_MS]);

  const endTurn = useCallback(() => {
    setPhase("turnEnd");
    setCard(null);
    sendCard(null);
  }, [sendCard]);

  const finishGame = () =>
    finish({
      kind: "taboo",
      teamScores: scores,
      players: players.map((p) => ({
        name: p.name,
        emoji: p.emoji,
        team: p.team,
        score: scores[p.team],
      })),
    });

  const nextTurn = () => {
    if (turn + 1 >= totalTurns) {
      finishGame();
      return;
    }
    setTurn((t) => t + 1);
    setPhase("ready");
  };

  const skips = history.filter((h) => h.result === "skip").length;

  const record = useCallback(
    (result: "correct" | "skip" | "foul") => {
      if (phase !== "play" || !card || handled.current.has(card.id)) return;
      if (result === "skip" && skips >= MAX_SKIPS) return;
      handled.current.add(card.id);
      const delta = result === "correct" ? 1 : result === "foul" ? -1 : 0;
      if (result === "correct") sfx.correct();
      else if (result === "foul") sfx.wrong();
      else sfx.pop();
      if (delta) setScores((s) => ({ ...s, [team]: s[team] + delta }));
      setHistory((h) => [...h, { word: card.word, result }]);
      drawCard();
    },
    [phase, card, skips, team, drawCard, MAX_SKIPS],
  );

  // المؤقت
  useEffect(() => {
    if (phase !== "play") return;
    const t = setInterval(() => {
      const left = endsAt.current - gameNow();
      setRemaining(Math.max(0, left));
      if (left <= 0) endTurn();
    }, 250);
    return () => clearInterval(t);
  }, [phase, endTurn]);

  // أفعال الجوالات: الموصّف يبدأ ويسجل صح أو تخطي، والفريق الثاني يسجل ممنوعة
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type === "start-turn" && a.from === describer?.id) startTurn();
      if (a.type !== "taboo" || !card || a.cardId !== card.id) return;
      if (
        (a.result === "correct" || a.result === "skip") &&
        a.from === describer?.id
      )
        record(a.result);
      // لو اثنين من الفريق الثاني ضغطوا على نفس الغلطة، الثانية توصل والكلمة الجديدة توها طالعة: نتجاهلها
      if (
        a.result === "foul" &&
        watchers.some((w) => w.id === a.from) &&
        Date.now() - cardAt.current > FOUL_GRACE_MS
      )
        record("foul");
    });
    return () => onAction(null);
  }, [onAction, describer, watchers, card, startTurn, record]);

  useEffect(
    () => () => players.forEach((p) => sendPrivate(p.id, null)),
    [players, sendPrivate],
  );

  const turnCorrect = history.filter((h) => h.result === "correct").length;
  const turnFouls = history.filter((h) => h.result === "foul").length;

  useEffect(() => {
    publish({
      kind: "taboo",
      phase,
      turn,
      totalTurns,
      team,
      describerId: describer?.id ?? null,
      durationMs: DURATION_MS,
      scores,
      turnCorrect,
      turnSkips: skips,
      maxSkips: MAX_SKIPS,
      turnFouls,
      history: phase === "turnEnd" ? history : [],
    });
  }, [
    publish,
    phase,
    turn,
    totalTurns,
    team,
    describer?.id,
    scores,
    turnCorrect,
    skips,
    turnFouls,
    history,
    DURATION_MS,
    MAX_SKIPS,
  ]);

  const secs = Math.ceil(remaining / 1000);

  return (
    <HostShell
      title="🤐 ولا كلمة"
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            {totalTurns <= 2
              ? turn === 0
                ? "دور الفريق الأول"
                : "دور الفريق الثاني (الأخير)"
              : `جولة ${ar(Math.floor(turn / 2) + 1)} من ${ar(Math.ceil(totalTurns / 2))}`}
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        {(["a", "b"] as TeamId[]).map((t) => (
          <div
            key={t}
            className={`flex items-center gap-3 rounded-[22px] px-5 py-2 ${t === "a" ? "-rotate-1 bg-saffron" : "rotate-1 bg-mint"} ${team === t ? "ring-4 ring-coffee" : ""}`}
          >
            <span className="font-display text-3xl">{teamName(t)}</span>
            <span className="font-display text-4xl leading-none">
              {ar(scores[t])}
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-1 flex-wrap items-center justify-center gap-10">
        <Dallool
          mood={
            phase === "play" ? "think" : phase === "turnEnd" ? "wow" : "happy"
          }
          className="h-[260px] w-[220px]"
        />

        <div className="flex min-w-[340px] max-w-[680px] flex-1 flex-col gap-4">
          {!describer && (
            <p className="rounded-2xl bg-rose p-4 text-xl">
              ما فيه لاعبين في {teamName(team)}. وزّعوا اللاعبين على الفريقين.
            </p>
          )}

          {phase === "ready" && describer && (
            <>
              <span className="text-2xl">دور {teamName(team)}</span>
              <h1 className="font-display text-6xl leading-tight">
                {describer.emoji} {describer.name}{" "}
                <span className="text-shemagh">يوصّف</span>
              </h1>
              <p className="text-xl leading-relaxed">
                الكلمة تطلع على جوال {describer.name} بس. {teamName(team)}{" "}
                يخمّنون، و{teamName(otherTeam(team))} يراقبون الكلمات الممنوعة من
                جوالاتهم.
              </p>
              <button
                type="button"
                onClick={startTurn}
                className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                ابدأ الدور ⏱️
              </button>
            </>
          )}

          {phase === "play" && describer && (
            <>
              <span
                className={`self-start rounded-[20px] px-6 py-2 font-display text-7xl text-white ${secs <= 10 ? "bg-shemagh" : "bg-coffee"}`}
              >
                ⏱️ {ar(secs)}
              </span>
              <h1 className="font-display text-5xl leading-tight">
                {describer.emoji} {describer.name} يوصّف لـ{teamName(team)} 🗣️
              </h1>
              <div className="flex flex-wrap gap-3 text-2xl">
                <span className="rounded-2xl bg-mint px-4 py-2">
                  ✅ {ar(turnCorrect)}
                </span>
                {MAX_SKIPS > 0 && (
                  <span className="rounded-2xl bg-white px-4 py-2">
                    ⏭️ {ar(skips)}
                    {MAX_SKIPS < 99 && ` من ${ar(MAX_SKIPS)}`}
                  </span>
                )}
                <span className="rounded-2xl bg-rose px-4 py-2">
                  🚫 {ar(turnFouls)}
                </span>
              </div>
              <button
                type="button"
                onClick={endTurn}
                className="self-start rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand"
              >
                إنهاء الدور
              </button>
            </>
          )}

          {phase === "turnEnd" && (
            <>
              <h1 className="font-display text-5xl">
                {turnCorrect - turnFouls > 0
                  ? `${teamName(team)} جابوا ${ar(turnCorrect - turnFouls)} ${turnCorrect - turnFouls === 1 ? "نقطة" : "نقاط"} 🔥`
                  : turnCorrect - turnFouls === 0
                    ? `${teamName(team)} ما جابوا نقاط هالدور 😅`
                    : `${teamName(team)} خسروا ${ar(turnFouls - turnCorrect)} ${turnFouls - turnCorrect === 1 ? "نقطة" : "نقاط"} 😬`}
              </h1>
              <div className="flex flex-wrap gap-2">
                {history.map((h, i) => (
                  <span
                    key={i}
                    className={`rounded-2xl px-4 py-2 text-xl ${h.result === "correct" ? "bg-mint" : h.result === "foul" ? "bg-rose" : "bg-white opacity-60"}`}
                  >
                    {h.result === "correct"
                      ? "✅"
                      : h.result === "foul"
                        ? "🚫"
                        : "⏭️"}{" "}
                    {h.word}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={nextTurn}
                className="self-start rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                {turn + 1 >= totalTurns ? "النتيجة 🏆" : "الدور الجاي ←"}
              </button>
            </>
          )}
        </div>
      </div>
    </HostShell>
  );
}
