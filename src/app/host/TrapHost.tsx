"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import QuestionImage from "@/components/QuestionImage";
import RoundSplash from "@/components/RoundSplash";
import Scene from "@/components/Scenes";
import { arDigits, matches, nearYear, normalizeAnswer, numericAnswer, shapeNumeric, shuffled } from "@/lib/answer-match";
import { FOOL_PTS, TRUTH_PTS } from "@/lib/lies";
import { type GameOptions, opt } from "@/lib/options";
import { CHOICES_ONLY, type Category, type Question, fetchCategories, fetchQuestions, markSeen } from "@/lib/questions";
import { type PlayerAction, type TrapState, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const PICK_SECS = 15;
const READY = 3;
const VOTE_SECS = 30;
const TITLE = "🪤 الفخ";
const TRUTH = "truth";
/** أقل عدد خيارات وقت التصويت: نكمّلها بالخيارات الغلط حقت السؤال */
const MIN_OPTIONS = 4;
/** فئات ما تنفع هنا */
const SKIP = new Set(["riyadh-landmarks"]);

type Option = { id: string; text: string; authors: string[]; house?: boolean };
type Cat = { id: string; name: string; emoji: string };

/** الفخ: كل جولة واحد يختار الفئة، والكل يكتب جواب غلط مقنع، وبعدين الكل يدوّر الصح */
export default function TrapHost({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const { onAction, publish, finish } = ctx;
  const [setup] = useState(() => ({
    secs: opt("trap", options, "seconds"),
    total: opt("trap", options, "count"),
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
  }));
  const { secs, total, players } = setup;
  const [cats, setCats] = useState<Cat[] | null>(null);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<TrapState["phase"]>("pick");
  const [secsLeft, setSecsLeft] = useState(PICK_SECS);
  const [choices, setChoices] = useState<Cat[] | null>(null);
  const [cat, setCat] = useState<Cat | null>(null);
  const [q, setQ] = useState<Question | null>(null);
  const [lies, setLies] = useState<Record<string, string>>({});
  const [truthHits, setTruthHits] = useState<string[]>([]);
  const [opts, setOpts] = useState<Option[] | null>(null);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [points, setPoints] = useState<Record<string, number> | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [fools, setFools] = useState<Record<string, number>>({});
  const [loadError, setLoadError] = useState(false);
  const liesRef = useRef<Record<string, string>>({});
  const votesRef = useRef<Record<string, string>>({});
  const optsRef = useRef<Option[] | null>(null);
  const rid = `${code}-t${index}`;
  const chooser = players[index % players.length] ?? null;
  const numeric = q ? numericAnswer(q.answer) : null;

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  });
  const presentIds = players.filter((x) => ctx.players.some((y) => y.id === x.id)).map((x) => x.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });

  // الفئات مرة وحدة، وكل جولة ٤ منها عشوائية
  useEffect(() => {
    fetchCategories()
      .then((list: Category[]) => {
        const all = list.filter((c) => !SKIP.has(c.id) && !CHOICES_ONLY.has(c.id)).map((c) => ({ id: c.id, name: c.name, emoji: c.emoji }));
        setCats(all);
        setChoices(shuffled(all).slice(0, 4));
      })
      .catch(() => setLoadError(true));
  }, []);

  /** الفئة انختارت: نجيب سؤال منها */
  const choose = useCallback(
    (c: Cat) => {
      if (phaseRef.current !== "pick") return;
      phaseRef.current = "ready";
      setCat(c);
      sfx.whoosh();
      fetchQuestions(c.id, 1)
        .then(([question]) => {
          if (!question) throw new Error("empty");
          markSeen([question.id]);
          setQ(question);
          setSecsLeft(READY);
          setPhase("ready");
        })
        .catch(() => {
          // الفئة فاضية: نرجع للاختيار بفئات ثانية
          phaseRef.current = "pick";
          setChoices((old) => (cats ? shuffled(cats.filter((x) => x.id !== c.id)).slice(0, 4) : old));
          setSecsLeft(PICK_SECS);
          setCat(null);
        });
    },
    [cats],
  );

  const startVote = useCallback(() => {
    if (phaseRef.current !== "write" || !q) return;
    phaseRef.current = "vote";
    const merged: Option[] = [];
    for (const [pid, text] of Object.entries(liesRef.current)) {
      const same = merged.find((o) => normalizeAnswer(o.text) === normalizeAnswer(text));
      if (same) same.authors.push(pid);
      else merged.push({ id: `o${merged.length}`, text, authors: [pid] });
    }
    const all: Option[] = [...merged, { id: TRUTH, text: q.answer, authors: [] }];
    for (const d of shuffled([q.wrong1, q.wrong2, q.wrong3].filter((x): x is string => !!x))) {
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
  }, [q]);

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

  // العدّاد لكل مرحلة
  useEffect(() => {
    if (phase !== "pick" && phase !== "ready" && phase !== "write" && phase !== "vote") return;
    if (phase === "pick" && !choices) return;
    const s = phase === "pick" ? PICK_SECS : phase === "ready" ? READY : phase === "write" ? secs : VOTE_SECS;
    const endsAt = gameNow() + s * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "pick") {
        if (choices) choose(choices[Math.floor(Math.random() * choices.length)]);
      } else if (phase === "ready") {
        setSecsLeft(secs);
        setPhase("write");
      }
      else if (phase === "write") startVote();
      else reveal();
    }, 200);
    return () => clearInterval(t);
  }, [phase, index, secs, choices, choose, startVote, reveal]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (!players.some((x) => x.id === a.from)) return;
      if (a.type === "trap-pick" && a.rid === rid && phaseRef.current === "pick" && a.from === chooser?.id) {
        const c = choices?.find((x) => x.id === a.category);
        if (c) choose(c);
      }
      if (!q) return;
      if (a.type === "lies-write" && a.rid === rid && phaseRef.current === "write") {
        let text = String(a.text ?? "").trim().slice(0, 50);
        if (!text) return;
        const shape = numericAnswer(q.answer);
        if (shape) {
          // الجواب رقم: الفخ لازم يكون رقم بنفس الشكل
          if (!/[0-9٠-٩]/.test(text)) return;
          text = shapeNumeric(text, shape);
        }
        if (matches(arDigits(text), [arDigits(q.answer)]) || nearYear(text, q.answer, q.question)) {
          // كتب الصح بالغلط (أو سنة قبله أو بعده): يكتب فخ ثاني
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
  }, [onAction, rid, q, players, chooser, choices, choose, startVote, reveal]);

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
    setQ(null);
    setCat(null);
    setChoices(cats ? shuffled(cats).slice(0, 4) : null);
    setSecsLeft(PICK_SECS);
    setIndex((i) => i + 1);
    setPhase("pick");
  };

  useEffect(() => {
    publish({
      kind: "trap",
      phase,
      rid,
      index,
      total,
      secsLeft,
      players,
      chooser: chooser?.id ?? null,
      choices: phase === "pick" ? choices : null,
      question: q && cat && phase !== "pick" && phase !== "ready" ? { text: q.question, category: `${cat.emoji} ${cat.name}`, image: q.image_url ?? null, numeric } : null,
      submittedIds: Object.keys(lies),
      truthHits,
      options: opts && (phase === "vote" || phase === "reveal") ? opts.map((o) => ({ id: o.id, text: o.text, authors: o.authors })) : null,
      votedIds: Object.keys(votes),
      truthId: phase === "reveal" ? TRUTH : null,
      votes: phase === "reveal" ? votes : null,
      points: phase === "reveal" ? points : null,
      scores,
    });
  }, [publish, phase, rid, index, total, secsLeft, players, chooser, choices, q, cat, numeric, lies, truthHits, opts, votes, points, scores]);

  const finishGame = () => {
    const ranked = players.map((x) => ({ ...x, team: "a" as const, score: scores[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = [...players].sort((a, b) => (fools[b.id] ?? 0) - (fools[a.id] ?? 0))[0];
    const tied = players.filter((p) => (fools[p.id] ?? 0) === (fools[best?.id ?? ""] ?? 0)).length > 1;
    finish({
      kind: "trap",
      headline:
        best && (fools[best.id] ?? 0) > 0 && !tied
          ? `🪤 ${best.emoji} ${best.name} ملك الفخوخ (طاح بفخوخه ${ar(fools[best.id])} ${fools[best.id] === 1 ? "مرة" : "مرات"})`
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

  if (loadError)
    return (
      <HostShell title={TITLE} code={code} right={right}>
        <p className="m-auto text-2xl">ما قدرنا نجيب الفئات 😕 جرّب مرة ثانية</p>
      </HostShell>
    );

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "pick" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <h1 className="font-display text-[clamp(34px,4.4vw,60px)] leading-tight">
            {chooser?.emoji} {chooser?.name} يختار الفئة من جواله 📱
          </h1>
          <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
          <div className="grid w-full max-w-[980px] grid-cols-2 gap-4 md:grid-cols-4">
            {(choices ?? []).map((c) => (
              <button key={c.id} type="button" onClick={() => choose(c)} className="overflow-hidden rounded-[24px] bg-white shadow-[0_5px_0_rgba(59,36,24,0.12)]">
                <Scene id={c.id} />
                <span className="block p-3 font-display text-2xl">
                  {c.emoji} {c.name}
                </span>
              </button>
            ))}
          </div>
          <p className="text-lg opacity-70">ولو ما اختار، دلّول يختار عنه 🎰</p>
        </div>
      )}

      {phase === "ready" && cat && (
        <>
          <RoundSplash key={`r${index}`} text={`جولة ${ar(index + 1)}`} sub={`${cat.emoji} ${cat.name}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="think" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">جهّزوا فخوخكم 🪤</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase === "write" && q && cat && (
        <div className="anim-in flex min-h-0 flex-1 flex-col justify-center gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full bg-white px-4 py-1.5 text-xl font-medium">
              {cat.emoji} {cat.name}
            </span>
            <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
          </div>
          <h1 className="font-display text-[clamp(34px,4.2vw,64px)] leading-[1.35]">{q.question}</h1>
          <QuestionImage src={q.image_url} className="max-h-[34vh] self-center" />
          <p className="text-[clamp(20px,2vw,28px)]">اكتب بجوالك جواب غلط يطيّح فيه الباقين 😏</p>
          {numeric && (
            <p className="self-start rounded-2xl bg-saffron px-5 py-2 text-[clamp(18px,1.8vw,26px)] font-medium">
              🔢 الجواب رقم: اكتبوا الرقم بالأرقام{(numeric.prefix + numeric.suffix).trim() ? `، ويطلع كذا: «${`${numeric.prefix}١٢${numeric.suffix}`.trim()}»` : ""}
            </p>
          )}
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

      {(phase === "vote" || phase === "reveal") && opts && q && (
        <div className="anim-in flex min-h-0 flex-1 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-[clamp(24px,2.6vw,40px)] leading-snug">{q.question}</h2>
            {phase === "vote" ? (
              <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
            ) : (
              <button type="button" onClick={next} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
                {index + 1 >= total ? "النتيجة 🏆" : "الجولة الجاية ←"}
              </button>
            )}
          </div>
          {q.image_url && <QuestionImage src={q.image_url} className="max-h-[22vh] self-center" />}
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
                  <span className="font-display text-[clamp(24px,2.4vw,38px)]">
                    {phase === "reveal" && (truth ? "✅ " : "🪤 ")}
                    {o.text}
                  </span>
                  {phase === "reveal" && (
                    <>
                      <span className="text-lg">{truth ? "الجواب الصح" : o.authors.length ? `فخ ${o.authors.map(nameOf).join(" و")}` : "فخ دلّول ☕"}</span>
                      <span className="flex flex-wrap gap-1.5">
                        {voters.length ? (
                          voters.map((v) => (
                            <span key={v} className="rounded-full bg-white/80 px-3 py-1 text-base">
                              {nameOf(v)}
                            </span>
                          ))
                        ) : (
                          <span className="text-base opacity-60">{truth ? "محد لقطه" : "محد طاح فيه"}</span>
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
                  {p.emoji} {p.name} <b dir="ltr">+{ar(points[p.id] ?? 0)}</b>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين ملك الفخوخ؟ 🪤</h1>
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
