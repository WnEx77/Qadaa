"use client";

import { countAr, SECS } from "@/lib/room";
import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { CAT_SETS, type CellStatus, cellStatus, pickLetters, scoreRound } from "@/lib/letters";
import { normalizeAnswer } from "@/lib/answer-match";
import { type GameOptions, opt } from "@/lib/options";
import { type LettersState, type PlayerAction, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 4;
/** بعد ما أحد يضغط «خلصت» يبقى للباقين كذا ثانية */
const STOP_SECS = 10;
const TITLE = "✍️ اسم حيوان جماد";

/** اسم حيوان جماد: حرف على التلفزيون، وكل واحد يعبّي الخانات بجواله */
export default function LettersHost({ ctx, code, options, preload }: { ctx: HostContext; code: string; options?: GameOptions; preload?: string[] }) {
  const { onAction, publish, finish } = ctx;
  const [setup] = useState(() => {
    const rounds = opt("letters", options, "count");
    return {
      secs: opt("letters", options, "seconds"),
      cats: CAT_SETS[opt("letters", options, "cats")] ?? CAT_SETS[0],
      letters: preload ?? pickLetters(rounds),
      players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
    };
  });
  const { secs, cats, letters, players } = setup;
  const total = letters.length;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<LettersState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [stopBy, setStopBy] = useState<string | null>(null);
  const [endsAt, setEndsAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [override, setOverride] = useState<Record<string, "ok" | "bad">>({});
  const [roundPts, setRoundPts] = useState<{ cell: Record<string, number>; total: Record<string, number> } | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const answersRef = useRef<Record<string, string[]>>({});
  const letter = letters[index] ?? "";
  const rid = `${code}-l${index}`;

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });

  const status = useCallback(
    (pid: string, ci: number): CellStatus => cellStatus(answers[pid]?.[ci], letter, override[`${pid}:${ci}`]),
    [answers, letter, override],
  );

  // الكتابة تبدأ بعد العد
  useEffect(() => {
    if (phase !== "ready") return;
    const until = gameNow() + READY * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((until - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      setEndsAt(gameNow() + secs * 1000);
      setSecsLeft(secs);
      setPhase("write");
    }, 200);
    return () => clearInterval(t);
  }, [phase, index, secs]);

  useEffect(() => {
    if (phase !== "write") return;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      sfx.whoosh();
      setPhase("review");
    }, 200);
    return () => clearInterval(t);
  }, [phase, endsAt]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (phaseRef.current !== "write" || !players.some((p) => p.id === a.from)) return;
      if (a.type === "letters-fill" && a.rid === rid && Array.isArray(a.answers)) {
        const clean = cats.map((_, i) => String(a.answers[i] ?? "").slice(0, 30));
        answersRef.current = { ...answersRef.current, [a.from]: clean };
        setAnswers(answersRef.current);
      }
      if (a.type === "letters-stop" && a.rid === rid && !stopBy) {
        const mine = answersRef.current[a.from] ?? [];
        if (cats.some((_, i) => !(mine[i] ?? "").trim())) return;
        setStopBy(a.from);
        sfx.buzz();
        setEndsAt((e) => Math.min(e, gameNow() + STOP_SECS * 1000));
      }
    });
    return () => onAction(null);
  }, [onAction, rid, players, cats, stopBy]);

  const toggle = (pid: string, ci: number) => {
    if (phase !== "review") return;
    const cur = status(pid, ci);
    if (cur === "empty") return;
    setOverride((o) => ({ ...o, [`${pid}:${ci}`]: cur === "ok" ? "bad" : "ok" }));
  };

  const score = () => {
    const r = scoreRound(
      Object.fromEntries(players.map((p) => [p.id, answers[p.id] ?? []])),
      cats.length,
      status,
    );
    setRoundPts(r);
    setScores((old) => {
      const n = { ...old };
      for (const [pid, v] of Object.entries(r.total)) n[pid] = (n[pid] ?? 0) + v;
      return n;
    });
    sfx.correct();
    setPhase("reveal");
  };

  const next = () => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    answersRef.current = {};
    setAnswers({});
    setOverride({});
    setRoundPts(null);
    setStopBy(null);
    setSecsLeft(READY);
    setIndex((i) => i + 1);
    setPhase("ready");
  };

  const rejected = Object.keys(answers).flatMap((pid) => cats.map((_, ci) => (status(pid, ci) === "bad" ? `${pid}:${ci}` : null)).filter((x): x is string => !!x));
  const filledIds = players.filter((p) => cats.every((_, i) => (answers[p.id]?.[i] ?? "").trim())).map((p) => p.id);
  const showAnswers = phase === "review" || phase === "reveal";

  useEffect(() => {
    publish({
      kind: "letters",
      phase,
      rid,
      index,
      total,
      letter: phase === "ready" ? "" : letter,
      cats,
      secsLeft,
      stopBy,
      players,
      filledIds,
      answers: showAnswers ? answers : null,
      rejected: showAnswers ? rejected : [],
      points: phase === "reveal" && roundPts ? roundPts.cell : null,
      scores,
    });
    // rejected و filledIds مشتقة من answers و override
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, phase, rid, index, total, letter, cats, secsLeft, stopBy, players, answers, override, roundPts, scores]);

  const finishGame = () => {
    const ranked = players.map((x) => ({ ...x, team: "a" as const, score: scores[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    finish({
      kind: "letters",
      headline: best?.score ? `👑 ${best.emoji} ${best.name} أسرع قلم بالجمعة` : undefined,
      teamScores: { a: 0, b: 0 },
      players: ranked,
      solo: true,
    });
  };

  const nameOf = (id: string) => {
    const x = players.find((y) => y.id === id);
    return x ? `${x.emoji} ${x.name}` : "";
  };

  // كم واحد كتب نفس الجواب بنفس الخانة
  const dupCount = (pid: string, ci: number) => {
    const n = normalizeAnswer(answers[pid]?.[ci] ?? "");
    return players.filter((p) => status(p.id, ci) === "ok" && normalizeAnswer(answers[p.id]?.[ci] ?? "") === n).length;
  };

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
  const totals = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`جولة ${ar(index + 1)}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="think" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">وش الحرف؟ 🎲</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase === "write" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <div className="pop-in flex h-[clamp(160px,22vw,280px)] w-[clamp(160px,22vw,280px)] items-center justify-center rounded-full bg-shemagh font-display text-[clamp(110px,15vw,200px)] leading-none text-white shadow-[0_10px_0_var(--color-shemagh-dark)]">
            {letter}
          </div>
          <p className="text-[clamp(22px,2.4vw,34px)]">{cats.join(" · ")}</p>
          <span className={`rounded-full px-6 py-2 font-display text-5xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
          {stopBy && <p className="pop-in rounded-[20px] bg-saffron px-6 py-2 font-display text-3xl">✋ {nameOf(stopBy)} خلّص! باقي {countAr(secsLeft, SECS)}</p>}
          <div className="flex flex-wrap justify-center gap-2">
            {players.map((p) => (
              <span key={p.id} className={`rounded-2xl px-4 py-1.5 text-lg ${filledIds.includes(p.id) ? "bg-mint" : "bg-white"}`}>
                {p.emoji} {p.name} {filledIds.includes(p.id) ? "✅" : `${ar(cats.filter((_, i) => (answers[p.id]?.[i] ?? "").trim()).length)}/${ar(cats.length)}`}
              </span>
            ))}
          </div>
        </div>
      )}

      {showAnswers && (
        <div className="anim-in flex min-h-0 flex-1 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-3">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-shemagh font-display text-5xl text-white">{letter}</span>
              <span className="text-xl">
                {phase === "review" ? "اضغط على أي جواب غلط عشان ترفضه (أو تقبله) 👆" : "١٠ للجواب اللي ما كتبه غيرك، و٥ للمكرر"}
              </span>
            </span>
            {phase === "review" ? (
              <button type="button" onClick={score} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
                احسب النقاط ✅
              </button>
            ) : (
              <button type="button" onClick={next} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
                {index + 1 >= total ? "النتيجة 🏆" : "الجولة الجاية ←"}
              </button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-auto rounded-[24px] bg-white p-3">
            <table className="w-full border-separate border-spacing-1.5 text-center">
              <thead>
                <tr className="text-xl">
                  <th className="text-start">اللاعب</th>
                  {cats.map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                  {phase === "reveal" && <th>الجولة</th>}
                  {phase === "reveal" && <th>المجموع</th>}
                </tr>
              </thead>
              <tbody>
                {players.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap text-start text-xl font-medium">{nameOf(p.id)}</td>
                    {cats.map((_, ci) => {
                      const st = status(p.id, ci);
                      const text = answers[p.id]?.[ci]?.trim() ?? "";
                      const dup = st === "ok" && dupCount(p.id, ci) > 1;
                      const pts = roundPts?.cell[`${p.id}:${ci}`];
                      return (
                        <td key={ci}>
                          <button
                            type="button"
                            disabled={st === "empty" || phase !== "review"}
                            onClick={() => toggle(p.id, ci)}
                            aria-label={`${text || "فاضي"}: ${st === "ok" ? "مقبول" : st === "bad" ? "مرفوض" : "فاضي"}`}
                            className={`w-full rounded-xl px-2 py-2 text-xl transition ${
                              st === "empty" ? "bg-sand/50 opacity-50" : st === "bad" ? "bg-rose text-shemagh" : dup ? "bg-saffron/60" : "bg-mint"
                            } ${phase === "review" && st !== "empty" ? "hover:ring-4 hover:ring-coffee" : ""}`}
                          >
                            <span className={st === "bad" ? "line-through" : ""}>{text || "—"}</span>
                            {pts !== undefined && st !== "empty" && (
                              <span className="block text-base font-bold opacity-70" dir="ltr">
                                +{ar(pts)}
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                    {phase === "reveal" && <td className="font-display text-3xl">{ar(roundPts?.total[p.id] ?? 0)}</td>}
                    {phase === "reveal" && <td className="font-display text-3xl text-shemagh">{ar(scores[p.id] ?? 0)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-center text-lg opacity-70">🟩 مقبول · 🟨 مكرر · 🟥 مرفوض</p>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين أسرع قلم؟ ✍️</h1>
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
