"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import NumberLine from "@/components/NumberLine";
import RoundSplash from "@/components/RoundSplash";
import {
  type GuessQuestion,
  MODE_LABELS,
  REGION_MODES,
  bigText,
  guessScore,
  loadGuessQuestions,
  offText,
} from "@/lib/guess";
import { type GameOptions, opt } from "@/lib/options";
import { type GuessState, type PlayerAction, type TeamId, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const AUTO_NEXT = 18;
const COLORS = ["#d62839", "#3fa34d", "#2f6fd6", "#8e44ad", "#e67e22", "#16a085", "#c0398b", "#795548", "#34495e", "#b8860b"];
const TITLE = "🔢 خمّنها";
const round1 = (n: number) => Math.round(n * 10) / 10;

/** خمّنها: سؤال جوابه رقم على التلفزيون، وكل واحد يكتب تخمينه بجواله */
export default function GuessHost({
  ctx,
  code,
  options,
  preload,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
  /** للتجربة: أسئلة جاهزة بدل القاعدة */
  preload?: GuessQuestion[];
}) {
  const { onAction, publish, finish, quit } = ctx;
  const [setup] = useState(() => ({
    count: opt("guess", options, "count"),
    pickSecs: opt("guess", options, "seconds"),
    modes: REGION_MODES[opt("guess", options, "region")] ?? REGION_MODES[1],
    teamPlay: opt("guess", options, "teams") === 1,
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team as TeamId })),
  }));
  const { count, pickSecs, modes, teamPlay, players } = setup;
  const teamList = ctx.teams;
  const [qs, setQs] = useState<GuessQuestion[] | null>(preload ?? null);
  const [loadError, setLoadError] = useState("");
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<GuessState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [guesses, setGuesses] = useState<Record<string, number>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [teamScores, setTeamScores] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const [nextIn, setNextIn] = useState(AUTO_NEXT);
  const guessesRef = useRef<Record<string, number>>({});
  const q = qs?.[index] ?? null;
  const total = qs?.length ?? count;
  const rid = `${code}-n${index}`;
  const colorOf = (id: string) => COLORS[Math.max(0, players.findIndex((p) => p.id === id)) % COLORS.length];

  useEffect(() => {
    if (preload) return;
    let alive = true;
    loadGuessQuestions(count, modes)
      .then((list) => {
        if (!alive) return;
        if (!list.length) setLoadError("ما فيه أسئلة لهالوضع للحين 😅");
        else setQs(list);
      })
      .catch(() => alive && setLoadError("ما قدرنا نجيب الأسئلة. تأكد من النت وجرّب ثاني."));
    return () => {
      alive = false;
    };
  }, [count, modes, preload]);

  const presentIds = players.filter((p) => ctx.players.some((x) => x.id === p.id)).map((p) => p.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });

  const points: Record<string, number> = {};
  if (q) for (const p of players) if (guesses[p.id]) points[p.id] = guessScore(guesses[p.id], q.answer);

  /** نقاط الفريق في السؤال: متوسط نقاط أعضائه الموجودين (اللي ما خمّن = صفر) */
  const teamRound = (pts: Record<string, number>, ids: string[]) => {
    const out: Record<TeamId, number> = { a: 0, b: 0 };
    for (const t of ["a", "b"] as TeamId[]) {
      const members = players.filter((p) => p.team === t && ids.includes(p.id));
      if (members.length) out[t] = round1(members.reduce((n, p) => n + (pts[p.id] ?? 0), 0) / members.length);
    }
    return out;
  };

  const awarded = useRef(-1);
  const indexRef = useRef(0);
  useEffect(() => {
    indexRef.current = index;
  });
  const reveal = useCallback(() => {
    const i = indexRef.current;
    const question = qs?.[i];
    if (!question || awarded.current === i) return;
    awarded.current = i;
    const g = guessesRef.current;
    const pts: Record<string, number> = {};
    for (const p of players) if (g[p.id]) pts[p.id] = guessScore(g[p.id], question.answer);
    setScores((old) => {
      const nxt = { ...old };
      for (const id of Object.keys(pts)) nxt[id] = (nxt[id] ?? 0) + pts[id];
      return nxt;
    });
    if (teamPlay) {
      const tr = teamRound(pts, presentRef.current);
      setTeamScores((old) => ({ a: round1(old.a + tr.a), b: round1(old.b + tr.b) }));
    }
    if (Object.values(pts).some((n) => n >= 8)) sfx.correct();
    else sfx.wrong();
    setNextIn(AUTO_NEXT);
    setPhase("reveal");
    // teamRound تعتمد على players بس
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs, players, teamPlay]);

  useEffect(() => {
    if (!qs || (phase !== "ready" && phase !== "pick")) return;
    const secs = phase === "ready" ? READY : pickSecs;
    const endsAt = gameNow() + secs * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "ready") {
        setSecsLeft(pickSecs);
        setPhase("pick");
      } else reveal();
    }, 200);
    return () => clearInterval(t);
  }, [qs, phase, index, pickSecs, reveal]);

  const next = useCallback(() => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    guessesRef.current = {};
    setGuesses({});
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
      if (a.type !== "guess-pick" || a.rid !== rid || phase !== "pick") return;
      if (!players.some((p) => p.id === a.from) || guessesRef.current[a.from]) return;
      const v = Number(a.value);
      if (!Number.isFinite(v) || v <= 0 || v > 1e15) return;
      const ng = { ...guessesRef.current, [a.from]: v };
      guessesRef.current = ng;
      setGuesses(ng);
      sfx.pop();
      if (presentRef.current.every((id) => ng[id])) reveal();
    });
    return () => onAction(null);
  }, [onAction, rid, phase, players, reveal]);

  useEffect(() => {
    if (!qs) return;
    const shown = phase === "reveal";
    publish({
      kind: "guess",
      phase,
      rid,
      index,
      total,
      secsLeft,
      players,
      teams: teamPlay,
      submittedIds: Object.keys(guesses),
      question: q && phase !== "ready" ? { text: q.question, note: q.note, unit: q.unit, category: q.category } : null,
      answer: shown && q ? q.answer : null,
      explanation: shown && q ? q.explanation : null,
      guesses: shown ? guesses : null,
      points: shown ? points : null,
      scores,
      teamScores,
    });
    // points مشتقة من guesses
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, qs, phase, rid, index, total, secsLeft, guesses, scores, teamScores, teamPlay]);

  const teamName = (t: TeamId) => {
    const tm = teamList.find((x) => x.id === t);
    return tm ? `${tm.emoji} ${tm.name}` : t;
  };

  const finishGame = () => {
    const ranked = players.map((p) => ({ ...p, score: scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    if (teamPlay) {
      const win: TeamId | null = teamScores.a === teamScores.b ? null : teamScores.a > teamScores.b ? "a" : "b";
      finish({
        kind: "guess",
        headline: win ? `🏆 ${teamName(win)} أشطر بالتخمين` : "🤝 تعادل!",
        teamScores,
        players: ranked.map((p) => ({ ...p, team: p.team ?? "a" })),
      });
      return;
    }
    finish({
      kind: "guess",
      headline: best && best.score ? `👑 ${best.emoji} ${best.name} أشطر واحد بالتخمين (${ar(best.score)} من ${ar(total * 10)})` : undefined,
      teamScores: { a: 0, b: 0 },
      players: ranked.map((p) => ({ ...p, team: p.team ?? "a" })),
      solo: true,
    });
  };

  const right = (
    <span className="flex items-center gap-2">
      {teamPlay && (
        <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
          {teamName("a")} {ar(teamScores.a)} – {ar(teamScores.b)} {teamName("b")}
        </span>
      )}
      <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
        سؤال {ar(Math.min(index + 1, total))} من {ar(total)}
      </span>
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        إنهاء
      </button>
    </span>
  );

  if (loadError || !qs || !q) {
    return (
      <HostShell title={TITLE} code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Dallool mood={loadError ? "sad" : "think"} className="h-[180px] w-[150px]" />
          <h1 className="font-display text-4xl">{loadError || "دلّول يجيب الأسئلة…"}</h1>
          {loadError && (
            <button type="button" onClick={quit} className="rounded-full bg-white px-6 py-3 font-medium">
              رجوع
            </button>
          )}
        </div>
      </HostShell>
    );
  }

  const ranked = [...players].sort((a, b) => (points[b.id] ?? -1) - (points[a.id] ?? -1));
  const bestPts = Math.max(0, ...Object.values(points));
  const totals = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  const roundTeams = teamPlay ? teamRound(points, presentIds) : null;
  const marks = players
    .filter((p) => guesses[p.id])
    .map((p) => ({ id: p.id, value: guesses[p.id], emoji: p.emoji, color: colorOf(p.id) }));
  const modeTag = modes.length > 1 ? MODE_LABELS[q.mode] : null;

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`سؤال ${ar(index + 1)}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="think" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">جهّزوا عقولكم 🧠</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase === "pick" && (
        <div className="anim-in flex flex-1 flex-col justify-center gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-white px-4 py-1.5 text-xl font-medium">
              {modeTag ? `${modeTag} · ` : ""}
              {q.category}
            </span>
            <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
              ⏱️ {ar(secsLeft)}
            </span>
          </div>
          <h1 className="font-display text-[clamp(38px,4.6vw,72px)] leading-[1.25]">{q.question}</h1>
          {q.note && <p className="text-[clamp(20px,2vw,28px)] opacity-75">{q.note}</p>}
          <p className="text-[clamp(20px,2vw,28px)]">
            الجواب بـ<b>{q.unit}</b>، اكتبوا تخمينكم بجوالاتكم 📱
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {players.map((p) => (
              <span key={p.id} className={`rounded-2xl px-4 py-1.5 text-lg ${guesses[p.id] ? "bg-mint" : "bg-white opacity-60"}`}>
                {p.emoji} {p.name} {guesses[p.id] ? "✅" : "⏳"}
              </span>
            ))}
            <button type="button" onClick={reveal} className="rounded-full bg-white px-5 py-2 font-medium">
              اكشف الحين
            </button>
          </div>
        </div>
      )}

      {phase === "reveal" && (
        <div className="anim-in grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="flex min-h-0 flex-col gap-4">
            <h2 className="font-display text-[clamp(26px,2.6vw,40px)] leading-snug">{q.question}</h2>
            <div className="rounded-[28px] bg-white px-8 pb-4 pt-2">
              <NumberLine answer={q.answer} marks={marks} />
            </div>
            <div className="rounded-[24px] bg-saffron/60 p-5">
              <p className="font-display text-4xl">
                ⭐ {bigText(q.answer)} {q.unit}
              </p>
              {q.explanation && <p className="mt-2 text-xl leading-relaxed">{q.explanation}</p>}
              <p className="mt-2 text-[14px] opacity-70" dir="ltr">
                {q.as_of ? `(${q.as_of.toLocaleString("ar-SA", { useGrouping: false })}) ` : ""}
                {(() => {
                  try {
                    return new URL(q.source_url).hostname.replace(/^www\./, "");
                  } catch {
                    return "";
                  }
                })()}
              </p>
            </div>
          </div>
          <div className="flex min-h-0 flex-col gap-2">
            {roundTeams && (
              <div className="grid grid-cols-2 gap-2">
                {(["a", "b"] as TeamId[]).map((t) => (
                  <div key={t} className="rounded-[18px] bg-white p-3 text-center">
                    <div className="text-lg">{teamName(t)}</div>
                    <div className="font-display text-3xl" dir="ltr">+{ar(roundTeams[t])}</div>
                  </div>
                ))}
              </div>
            )}
            <div className="flex min-h-0 flex-col gap-2 overflow-auto">
              {ranked.map((p) => {
                const has = guesses[p.id] !== undefined;
                const top = has && points[p.id] === bestPts && bestPts > 0;
                return (
                  <div key={p.id} className={`flex items-center justify-between gap-3 rounded-[18px] bg-white px-4 py-2.5 ${top ? "ring-4 ring-saffron" : ""}`}>
                    <span className="flex min-w-0 items-center gap-2 text-xl font-medium">
                      <span className="inline-block h-4 w-4 shrink-0 rounded-full" style={{ background: colorOf(p.id) }} />
                      <span className="truncate">
                        {top ? "👑 " : ""}
                        {p.emoji} {p.name}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="font-display text-2xl">
                        {has ? bigText(guesses[p.id]) : "😴"}{" "}
                        <span className="ms-1 rounded-full bg-sand px-2 py-0.5 text-lg">
                          <span dir="ltr">+{ar(points[p.id] ?? 0)}</span>
                        </span>
                      </span>
                      {has && <span className="text-[14px] opacity-70">{offText(guesses[p.id], q.answer)}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-auto flex flex-col items-center gap-1 pt-2">
              <button
                type="button"
                onClick={next}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                {index + 1 >= total ? "النتيجة 🏆" : "السؤال الجاي ←"}
              </button>
              <span className="text-[14px] opacity-70">يكمل لحاله بعد {ar(nextIn)}</span>
            </div>
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">{teamPlay ? "مين الفريق الأشطر؟ 🏆" : "مين أشطر واحد بالتخمين؟ 🏆"}</h1>
          {teamPlay && (
            <div className="grid w-full max-w-[640px] grid-cols-2 gap-3">
              {(["a", "b"] as TeamId[]).map((t) => (
                <div key={t} className={`rounded-[22px] p-4 text-center ${teamScores[t] >= teamScores[t === "a" ? "b" : "a"] ? "bg-saffron" : "bg-white"}`}>
                  <div className="text-2xl">{teamName(t)}</div>
                  <div className="font-display text-5xl">{ar(teamScores[t])}</div>
                </div>
              ))}
            </div>
          )}
          <div className="flex w-full max-w-[640px] flex-col gap-2">
            {totals.map((p, i) => (
              <div key={p.id} className={`flex items-center justify-between rounded-[20px] px-5 py-3 text-2xl ${i === 0 && !teamPlay ? "bg-saffron" : "bg-white"}`}>
                <span className="font-medium">
                  {teamPlay ? "" : (["🥇", "🥈", "🥉"][i] ?? "")} {p.emoji} {p.name}
                </span>
                <span className="font-display text-3xl">
                  {ar(scores[p.id] ?? 0)} <span className="text-xl opacity-60">من {ar(total * 10)}</span>
                </span>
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
