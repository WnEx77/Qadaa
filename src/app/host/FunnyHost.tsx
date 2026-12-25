"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { shuffled } from "@/lib/answer-match";
import { FUNNY_PROMPTS, type FunnyPrompt, VOTE_PTS } from "@/lib/funny";
import { type GameOptions, opt } from "@/lib/options";
import { type FunnyState, type PlayerAction, ar } from "@/lib/room";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const VOTE_SECS = 30;
const TITLE = "😂 ضحّكنا";

/** authors: لو أكثر من واحد كتب نفس الجواب يندمجون بخيار واحد (author أولهم) */
type Option = { id: string; text: string; author: string; authors: string[] };
const same = (t: string) => t.trim().replace(/\s+/g, " ").replace(/[.!؟?،,]+$/, "").toLowerCase();

/** ضحّكنا: كل واحد يكتب أطرف جواب، والكل يصوّت للي ضحّكه */
export default function FunnyHost({ ctx, code, options, preload }: { ctx: HostContext; code: string; options?: GameOptions; preload?: FunnyPrompt[] }) {
  const { onAction, publish, finish } = ctx;
  const [setup] = useState(() => ({
    secs: opt("funny", options, "seconds"),
    list: preload ?? unseenFirst("funny", FUNNY_PROMPTS, (f) => f.id).slice(0, opt("funny", options, "count")),
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
  }));
  const { secs, list, players } = setup;
  const total = list.length;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<FunnyState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [opts, setOpts] = useState<Option[] | null>(null);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [points, setPoints] = useState<Record<string, number> | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const answersRef = useRef<Record<string, string>>({});
  const votesRef = useRef<Record<string, string>>({});
  const optsRef = useRef<Option[] | null>(null);
  const q = list[index] ?? null;
  const rid = `${code}-q${index}`;

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });
  const presentIds = players.filter((x) => ctx.players.some((y) => y.id === x.id)).map((x) => x.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });

  useEffect(() => {
    if (q) markSeenIds("funny", [q.id]);
  }, [q]);

  const score = useCallback(() => {
    const pts: Record<string, number> = {};
    for (const choice of Object.values(votesRef.current)) {
      for (const a of optsRef.current?.find((o) => o.id === choice)?.authors ?? []) pts[a] = (pts[a] ?? 0) + VOTE_PTS;
    }
    setPoints(pts);
    setScores((old) => {
      const n = { ...old };
      for (const [id, v] of Object.entries(pts)) n[id] = (n[id] ?? 0) + v;
      return n;
    });
    sfx.correct();
    phaseRef.current = "reveal";
    setPhase("reveal");
  }, []);

  const startVote = useCallback(() => {
    if (phaseRef.current !== "write") return;
    const merged: Option[] = [];
    for (const [author, text] of Object.entries(answersRef.current)) {
      const hit = merged.find((o) => same(o.text) === same(text));
      if (hit) hit.authors.push(author);
      else merged.push({ id: `a${merged.length}`, text, author, authors: [author] });
    }
    const list = shuffled(merged);
    optsRef.current = list;
    setOpts(list);
    if (list.length < 2) {
      // جواب واحد أو ولا جواب: ما فيه تصويت
      score();
      return;
    }
    phaseRef.current = "vote";
    sfx.whoosh();
    setSecsLeft(VOTE_SECS);
    setPhase("vote");
  }, [score]);

  const reveal = useCallback(() => {
    if (phaseRef.current !== "vote") return;
    score();
  }, [score]);

  useEffect(() => {
    if (phase !== "ready" && phase !== "write" && phase !== "vote") return;
    const s = phase === "ready" ? READY : phase === "write" ? secs : VOTE_SECS;
    const endsAt = gameNow() + s * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "ready") {
        setSecsLeft(secs);
        setPhase("write");
      } else if (phase === "write") startVote();
      else reveal();
    }, 200);
    return () => clearInterval(t);
  }, [phase, index, secs, startVote, reveal]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (!players.some((x) => x.id === a.from)) return;
      if (a.type === "funny-write" && a.rid === rid && phaseRef.current === "write") {
        const text = String(a.text ?? "").trim().slice(0, 70);
        if (!text || answersRef.current[a.from]) return;
        answersRef.current = { ...answersRef.current, [a.from]: text };
        setAnswers(answersRef.current);
        sfx.pop();
        if (presentRef.current.every((id) => answersRef.current[id])) startVote();
      }
      if (a.type === "funny-vote" && a.rid === rid && phaseRef.current === "vote") {
        if (votesRef.current[a.from]) return;
        const o = optsRef.current?.find((x) => x.id === a.option);
        if (!o || o.authors.includes(a.from)) return;
        votesRef.current = { ...votesRef.current, [a.from]: o.id };
        setVotes(votesRef.current);
        sfx.pop();
        // اللي ما كتب جواب يصوّت بعد، بس اللي جوابه الوحيد ما يقدر
        const canVote = presentRef.current.filter((id) => (optsRef.current ?? []).some((x) => !x.authors.includes(id)));
        if (canVote.every((id) => votesRef.current[id])) reveal();
      }
    });
    return () => onAction(null);
  }, [onAction, rid, players, startVote, reveal]);

  const next = () => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    answersRef.current = {};
    votesRef.current = {};
    optsRef.current = null;
    setAnswers({});
    setVotes({});
    setOpts(null);
    setPoints(null);
    setSecsLeft(READY);
    setIndex((i) => i + 1);
    setPhase("ready");
  };

  useEffect(() => {
    publish({
      kind: "funny",
      phase,
      rid,
      index,
      total,
      secsLeft,
      players,
      prompt: q && phase !== "ready" ? q.text : null,
      submittedIds: Object.keys(answers),
      options: opts && (phase === "vote" || phase === "reveal") ? opts : null,
      votedIds: Object.keys(votes),
      votes: phase === "reveal" ? votes : null,
      points: phase === "reveal" ? points : null,
      scores,
    });
  }, [publish, phase, rid, index, total, secsLeft, players, q, answers, opts, votes, points, scores]);

  const finishGame = () => {
    const ranked = players.map((x) => ({ ...x, team: "a" as const, score: scores[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    finish({
      kind: "funny",
      headline: best?.score ? `👑 ${best.emoji} ${best.name} أخف دم بالجمعة 😂` : undefined,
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
  const votesFor = (oid: string) => Object.values(votes).filter((c) => c === oid).length;
  const blank = (text: string) => {
    const [a, b] = text.split("____");
    return (
      <>
        {a}
        <span className="mx-1 inline-block min-w-[4ch] border-b-4 border-dashed border-coffee/50" />
        {b}
      </>
    );
  };

  const right = (
    <span className="flex items-center gap-2">
      <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
        سؤال {ar(Math.min(index + 1, total))} من {ar(total)}
      </span>
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        ننهيها ⏹️
      </button>
    </span>
  );

  if (!q) return null;
  const ranked = opts ? [...opts].sort((a, b) => votesFor(b.id) - votesFor(a.id)) : [];
  const top = ranked.length ? votesFor(ranked[0].id) : 0;

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`سؤال ${ar(index + 1)}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="happy" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">جهّزوا خفة دمكم 😂</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase === "write" && (
        <div className="anim-in flex flex-1 flex-col justify-center gap-6">
          <span className={`self-end rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
          <h1 className="font-display text-[clamp(36px,4.4vw,68px)] leading-[1.35]">{blank(q.text)}</h1>
          <p className="text-[clamp(20px,2vw,28px)]">اكتب أطرف جواب بجوالك 📱 (بدون أسماء ناس حقيقيين 😉)</p>
          <div className="flex flex-wrap items-center gap-2">
            {players.map((p) => (
              <span key={p.id} className={`rounded-2xl px-4 py-1.5 text-lg ${answers[p.id] ? "bg-mint" : "bg-white opacity-60"}`}>
                {p.emoji} {p.name} {answers[p.id] ? "✅" : "✍️"}
              </span>
            ))}
            <button type="button" onClick={startVote} className="rounded-full bg-white px-5 py-2 font-medium">
              ابدأ التصويت
            </button>
          </div>
        </div>
      )}

      {(phase === "vote" || phase === "reveal") && opts && (
        <div className="anim-in flex min-h-0 flex-1 flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[clamp(26px,2.8vw,42px)] leading-snug">{blank(q.text)}</h2>
            {phase === "vote" ? (
              <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
            ) : (
              <button type="button" onClick={next} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
                {index + 1 >= total ? "النتيجة 🏆" : "السؤال الجاي ←"}
              </button>
            )}
          </div>
          {phase === "vote" && <p className="text-2xl">أي جواب ضحّككم أكثر؟ صوّتوا بجوالاتكم 😂</p>}
          {!opts.length && <p className="text-3xl">محد كتب شي 😴</p>}
          <div className="grid flex-1 content-start gap-3 md:grid-cols-2">
            {(phase === "reveal" ? ranked : opts).map((o, i) => {
              const v = votesFor(o.id);
              const best = phase === "reveal" && v > 0 && v === top;
              return (
                <div
                  key={o.id}
                  className={`pop-in flex flex-col gap-2 rounded-[24px] p-4 ${best ? "bg-saffron ring-4 ring-coffee" : "bg-white"}`}
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <span className="font-display text-[clamp(24px,2.4vw,38px)] leading-snug">
                    {best ? "👑 " : ""}
                    {o.text}
                  </span>
                  {phase === "reveal" && (
                    <span className="flex items-center justify-between text-lg">
                      <span>{o.authors.map(nameOf).join(" و")}</span>
                      <span className="font-bold">{v ? `${"😂".repeat(Math.min(v, 6))} ${ar(v)}` : "—"}</span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين أخف دم؟ 😂</h1>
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
