"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { matches, normalizeAnswer, shuffled } from "@/lib/answer-match";
import { FOOL_PTS, LIE_FACTS, type LieFact, TRUTH_PTS } from "@/lib/lies";
import { type GameOptions, opt } from "@/lib/options";
import { type LiesState, type PlayerAction, ar } from "@/lib/room";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const VOTE_SECS = 30;
const TITLE = "🤥 كذبة ولا حقيقة";
const TRUTH = "truth";
/** أقل عدد خيارات وقت التصويت: نكمّلها بكذبات دلّول */
const MIN_OPTIONS = 4;

type Option = { id: string; text: string; authors: string[]; house?: boolean };

/** كذبة ولا حقيقة: كل واحد يكتب كذبة مقنعة، وبعدين الكل يدوّر الجواب الصح */
export default function LiesHost({ ctx, code, options, preload }: { ctx: HostContext; code: string; options?: GameOptions; preload?: LieFact[] }) {
  const { onAction, publish, finish } = ctx;
  const [setup] = useState(() => ({
    secs: opt("lies", options, "seconds"),
    list: preload ?? unseenFirst("lies", LIE_FACTS, (f) => f.id).slice(0, opt("lies", options, "count")),
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
  }));
  const { secs, list, players } = setup;
  const total = list.length;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<LiesState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [lies, setLies] = useState<Record<string, string>>({});
  const [truthHits, setTruthHits] = useState<string[]>([]);
  const [opts, setOpts] = useState<Option[] | null>(null);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [points, setPoints] = useState<Record<string, number> | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  /** كم مرة صدّقوا كذبة كل واحد (للقب «أخطر كذّاب») */
  const [fools, setFools] = useState<Record<string, number>>({});
  const liesRef = useRef<Record<string, string>>({});
  const votesRef = useRef<Record<string, string>>({});
  const optsRef = useRef<Option[] | null>(null);
  const f = list[index] ?? null;
  const rid = `${code}-f${index}`;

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
    if (f) markSeenIds("lies", [f.id]);
  }, [f]);

  /** نجمع الكذبات (المتشابهة تصير خيار واحد) ونضيف الصح وكذبات دلّول */
  const startVote = useCallback(() => {
    if (phaseRef.current !== "write" || !f) return;
    phaseRef.current = "vote";
    const merged: Option[] = [];
    for (const [pid, text] of Object.entries(liesRef.current)) {
      const same = merged.find((o) => normalizeAnswer(o.text) === normalizeAnswer(text));
      if (same) same.authors.push(pid);
      else merged.push({ id: `o${merged.length}`, text, authors: [pid] });
    }
    const all: Option[] = [...merged, { id: TRUTH, text: f.answer[0], authors: [] }];
    for (const d of shuffled(f.decoys)) {
      if (all.length >= MIN_OPTIONS) break;
      if (all.some((o) => normalizeAnswer(o.text) === normalizeAnswer(d))) continue;
      all.push({ id: `h${all.length}`, text: d, authors: [], house: true });
    }
    const mixed = shuffled(all);
    optsRef.current = mixed;
    setOpts(mixed);
    sfx.whoosh();
    setSecsLeft(VOTE_SECS);
    setPhase("vote");
  }, [f]);

  const reveal = useCallback(() => {
    if (phaseRef.current !== "vote") return;
    phaseRef.current = "reveal";
    const pts: Record<string, number> = {};
    const fooled: Record<string, number> = {};
    const o = optsRef.current ?? [];
    for (const [voter, choice] of Object.entries(votesRef.current)) {
      if (choice === TRUTH) pts[voter] = (pts[voter] ?? 0) + TRUTH_PTS;
      else
        for (const a of o.find((x) => x.id === choice)?.authors ?? [])
          if (a !== voter) {
            pts[a] = (pts[a] ?? 0) + FOOL_PTS;
            fooled[a] = (fooled[a] ?? 0) + 1;
          }
    }
    setFools((old) => {
      const n = { ...old };
      for (const [id, v] of Object.entries(fooled)) n[id] = (n[id] ?? 0) + v;
      return n;
    });
    setPoints(pts);
    setScores((old) => {
      const n = { ...old };
      for (const [id, v] of Object.entries(pts)) n[id] = (n[id] ?? 0) + v;
      return n;
    });
    sfx.correct();
    setPhase("reveal");
  }, []);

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
      if (!f || !players.some((x) => x.id === a.from)) return;
      if (a.type === "lies-write" && a.rid === rid && phaseRef.current === "write") {
        const text = String(a.text ?? "").trim().slice(0, 50);
        if (!text) return;
        if (matches(text, f.answer)) {
          // كتب الصح بالغلط: يكتب كذبة ثانية
          const rest = { ...liesRef.current };
          delete rest[a.from];
          liesRef.current = rest;
          setLies(rest);
          setTruthHits((h) => (h.includes(a.from) ? h : [...h, a.from]));
          return;
        }
        liesRef.current = { ...liesRef.current, [a.from]: text };
        setLies(liesRef.current);
        setTruthHits((h) => h.filter((x) => x !== a.from));
        sfx.pop();
        if (presentRef.current.every((id) => liesRef.current[id])) startVote();
      }
      if (a.type === "lies-vote" && a.rid === rid && phaseRef.current === "vote") {
        if (votesRef.current[a.from]) return;
        const o = optsRef.current?.find((x) => x.id === a.option);
        if (!o || o.authors.includes(a.from)) return;
        votesRef.current = { ...votesRef.current, [a.from]: o.id };
        setVotes(votesRef.current);
        sfx.pop();
        if (presentRef.current.every((id) => votesRef.current[id])) reveal();
      }
    });
    return () => onAction(null);
  }, [onAction, rid, f, players, startVote, reveal]);

  const next = () => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    liesRef.current = {};
    votesRef.current = {};
    optsRef.current = null;
    setLies({});
    setVotes({});
    setOpts(null);
    setTruthHits([]);
    setPoints(null);
    setSecsLeft(READY);
    setIndex((i) => i + 1);
    setPhase("ready");
  };

  useEffect(() => {
    publish({
      kind: "lies",
      phase,
      rid,
      index,
      total,
      secsLeft,
      players,
      question: f && phase !== "ready" ? { text: f.text, category: f.cat } : null,
      submittedIds: Object.keys(lies),
      truthHits,
      options: opts && (phase === "vote" || phase === "reveal") ? opts.map((o) => ({ id: o.id, text: o.text, authors: o.authors })) : null,
      votedIds: Object.keys(votes),
      truthId: phase === "reveal" ? TRUTH : null,
      votes: phase === "reveal" ? votes : null,
      points: phase === "reveal" ? points : null,
      scores,
    });
  }, [publish, phase, rid, index, total, secsLeft, players, f, lies, truthHits, opts, votes, points, scores]);

  const finishGame = () => {
    const ranked = players.map((x) => ({ ...x, team: "a" as const, score: scores[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
    // «أخطر كذّاب» لأكثر واحد صدّقوا كذبه، مو لأكثر نقاط
    const liar = [...players].sort((a, b) => (fools[b.id] ?? 0) - (fools[a.id] ?? 0))[0];
    const tiedLiar = players.filter((p) => (fools[p.id] ?? 0) === (fools[liar?.id ?? ""] ?? 0)).length > 1;
    finish({
      kind: "lies",
      headline:
        liar && (fools[liar.id] ?? 0) > 0 && !tiedLiar
          ? `👑 ${liar.emoji} ${liar.name} أخطر كذّاب بالجمعة 😄 (صدّقوه ${ar(fools[liar.id])} ${fools[liar.id] === 1 ? "مرة" : "مرات"})`
          : undefined,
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
  const blank = (text: string, fill?: string) => {
    const [a, b] = text.split("____");
    return (
      <>
        {a}
        <span className={`mx-1 inline-block min-w-[3ch] rounded-xl px-3 ${fill ? "bg-saffron" : "border-b-4 border-dashed border-coffee/50"}`}>{fill ?? "؟"}</span>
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

  if (!f) return null;

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`سؤال ${ar(index + 1)}`} sub={f.cat} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="think" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">جهّزوا كذباتكم 🤥</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase === "write" && (
        <div className="anim-in flex flex-1 flex-col justify-center gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-white px-4 py-1.5 text-xl font-medium">{f.cat}</span>
            <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
          </div>
          <h1 className="font-display text-[clamp(36px,4.4vw,68px)] leading-[1.35]">{blank(f.text)}</h1>
          <p className="text-[clamp(20px,2vw,28px)]">اكتب بجوالك كذبة تقنع فيها الباقين إنها الصح 😏</p>
          <div className="flex flex-wrap items-center gap-2">
            {players.map((p) => (
              <span key={p.id} className={`rounded-2xl px-4 py-1.5 text-lg ${lies[p.id] ? "bg-mint" : "bg-white opacity-60"}`}>
                {p.emoji} {p.name} {lies[p.id] ? "✅" : "✍️"}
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
            <h2 className="font-display text-[clamp(26px,2.8vw,42px)] leading-snug">{blank(f.text, phase === "reveal" ? f.answer[0] : undefined)}</h2>
            {phase === "vote" ? (
              <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
            ) : (
              <button type="button" onClick={next} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
                {index + 1 >= total ? "النتيجة 🏆" : "السؤال الجاي ←"}
              </button>
            )}
          </div>
          {phase === "vote" && <p className="text-2xl">وش الجواب الصح؟ صوّتوا بجوالاتكم 📱 ({ar(Object.keys(votes).length)} من {ar(presentIds.length)})</p>}
          <div className="grid flex-1 content-start gap-3 md:grid-cols-2">
            {opts.map((o, i) => {
              const voters = Object.entries(votes)
                .filter(([, c]) => c === o.id)
                .map(([v]) => v);
              const truth = o.id === TRUTH;
              return (
                <div
                  key={o.id}
                  className={`pop-in flex flex-col gap-2 rounded-[24px] p-4 ${phase === "reveal" ? (truth ? "bg-mint ring-4 ring-cardamom" : "bg-rose") : "bg-white"}`}
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <span className="font-display text-[clamp(26px,2.6vw,40px)]">
                    {phase === "reveal" && (truth ? "✅ " : "🤥 ")}
                    {o.text}
                  </span>
                  {phase === "reveal" && (
                    <>
                      <span className="text-lg">
                        {truth ? "الحقيقة" : o.authors.length ? `كذبة ${o.authors.map(nameOf).join(" و")}` : "كذبة دلّول ☕"}
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        {voters.length ? (
                          voters.map((v) => (
                            <span key={v} className="rounded-full bg-white/80 px-3 py-1 text-base">
                              {nameOf(v)}
                            </span>
                          ))
                        ) : (
                          <span className="text-base opacity-60">محد صدّقها</span>
                        )}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          {phase === "reveal" && points && (
            <div className="flex flex-wrap gap-2">
              {players.map((p) => (
                <span key={p.id} className="rounded-full bg-white px-4 py-2 text-xl">
                  {p.emoji} {p.name}{" "}
                  <b dir="ltr">+{ar(points[p.id] ?? 0)}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين أخطر كذّاب؟ 😄</h1>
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
