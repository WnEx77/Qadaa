"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import {
  CALIBRATION_REFS,
  type Calibration,
  type Hsb,
  NO_CALIBRATION,
  calibrate,
  cleanCalibration,
  colorScore,
  css,
  randomColor,
  round1,
  textOn,
  verdict,
} from "@/lib/colors";
import { authedPost, firebaseReady } from "@/lib/firebase";
import { type GameOptions, opt } from "@/lib/options";
import { type ColorState, type PlayerAction, type TeamId, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import HostShell, { PauseToggle } from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const AUTO_NEXT = 12;
/** وقت الواصف يكتب وصفه */
const CLUE_SECS = 45;
const CALIB_KEY = "qadaa-tv-color";
const colorsWord = (n: number) => (n === 1 ? "لون واحد" : n === 2 ? "لونين" : n <= 10 ? `${ar(n)} ألوان` : `${ar(n)} لون`);

/** تذكّر اللون: لون يطلع ثواني على التلفزيون، والكل يحاول يطلّعه من جواله */
export default function ColorHost({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const { onAction, publish, finish, sendPrivate } = ctx;
  const [setup] = useState(() => {
    const describe = opt("color", options, "mode") === 1 && ctx.players.length >= 3;
    // واحد يوصف: كل واحد لازم يجيه دور يوصف، فالألوان على الأقل بعدد اللاعبين
    const total = describe ? Math.max(opt("color", options, "count"), ctx.players.length) : opt("color", options, "count");
    return {
      // واحد يوصف: يحتاج ٣ على الأقل (واحد يوصف واثنين يخمّنون)
      describe,
      showSecs: opt("color", options, "show"),
      pickSecs: opt("color", options, "seconds"),
      colors: Array.from({ length: total }, randomColor),
      players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
    };
  });
  const { showSecs, pickSecs, colors, players, describe } = setup;
  const [index, setIndex] = useState(0);
  // «واحد يوصف»: اللون يطلع بالجوال بس، فما نحتاج نطابق التلفزيون
  const [phase, setPhase] = useState<ColorState["phase"]>(() => (setup.describe ? "ready" : "calibrate"));
  // معايرة التلفزيون: محفوظة بالحساب (وبالجهاز احتياط)، وقبل كل لعبة نتأكد إنها للحين صح
  const [calib, setCalib] = useState<Calibration>(NO_CALIBRATION);
  const [calibStage, setCalibStage] = useState<"loading" | "confirm" | "adjust">("loading");
  const tv = (c: Hsb) => css(calibrate(c, calib));
  useEffect(() => {
    let off = false;
    const local = (() => {
      try {
        return cleanCalibration(JSON.parse(localStorage.getItem(CALIB_KEY) ?? "null"));
      } catch {
        return null;
      }
    })();
    const done = (saved: Calibration | null) => {
      if (off) return;
      if (saved) setCalib(saved);
      setCalibStage(saved ? "confirm" : "adjust");
    };
    if (!firebaseReady) done(local);
    else
      Promise.race([
        authedPost<{ color: Calibration | null }>("/api/screen", {}).then((r) => cleanCalibration(r.color)),
        new Promise<null>((r) => setTimeout(() => r(null), 4000)),
      ])
        .then((acc) => done(acc ?? local))
        .catch(() => done(local));
    return () => {
      off = true;
    };
  }, []);
  const startAfterCalibration = (save: boolean) => {
    if (save) {
      try {
        localStorage.setItem(CALIB_KEY, JSON.stringify(calib));
      } catch {}
      if (firebaseReady) authedPost("/api/screen", { color: calib }).catch(() => {});
    }
    sfx.pop();
    setSecsLeft(READY);
    setPhase("ready");
  };
  const [secsLeft, setSecsLeft] = useState(READY);
  const [guesses, setGuesses] = useState<Record<string, Hsb>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [nextIn, setNextIn] = useState(AUTO_NEXT);
  const guessesRef = useRef<Record<string, Hsb>>({});
  const target = colors[index];
  const rid = `${code}-${index}`;
  const describerId = describe ? (players[index % players.length]?.id ?? null) : null;
  const [clue, setClue] = useState<string | null>(null);

  // اللي حاضرين الحين: لو أحد طلع ما ننتظره
  const presentIds = players.filter((p) => ctx.players.some((x) => x.id === p.id)).map((p) => p.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });

  /** نقاط اللون: كل واحد حسب قربه، والواصف ياخذ متوسط اللي خمّنوا */
  const pointsFor = (g: Record<string, Hsb>, c: Hsb, desc: string | null) => {
    const pts: Record<string, number> = {};
    for (const p of players) if (p.id !== desc) pts[p.id] = g[p.id] ? colorScore(c, g[p.id]) : 0;
    if (desc) {
      const ids = Object.keys(g).filter((id) => id !== desc);
      pts[desc] = ids.length ? round1(ids.reduce((n, id) => n + pts[id], 0) / ids.length) : 0;
    }
    return pts;
  };
  const points = pointsFor(guesses, target, describerId);

  // الكشف: النقاط تنضاف مرة وحدة لكل لون
  const awarded = useRef(-1);
  const indexRef = useRef(0);
  useEffect(() => {
    indexRef.current = index;
  });
  const reveal = useCallback(() => {
    const i = indexRef.current;
    if (awarded.current === i) return;
    awarded.current = i;
    const pts = pointsFor(guessesRef.current, colors[i], describe ? (players[i % players.length]?.id ?? null) : null);
    setScores((old) => {
      const nxt = { ...old };
      for (const p of players) nxt[p.id] = round1((nxt[p.id] ?? 0) + (pts[p.id] ?? 0));
      return nxt;
    });
    sfx.correct();
    setPhase("reveal");
    // pointsFor تعتمد على players بس
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players, colors, describe]);

  // الواصف يشوف اللون بجواله بس
  useEffect(() => {
    if (describerId && phase !== "ready") sendPrivate(describerId, { kind: "color-target", round: rid, target });
  }, [describerId, phase, rid, target, sendPrivate]);

  // لو الواصف ما كتب وصف وخلص وقته، نتخطّى هاللون (next معرّفة تحت)
  const skipRef = useRef<() => void>(() => {});

  // المؤقتات: استعدوا ← اللون ← الاختيار
  useEffect(() => {
    if (phase !== "ready" && phase !== "show" && phase !== "clue" && phase !== "pick") return;
    const secs = phase === "ready" ? READY : phase === "show" ? showSecs : phase === "clue" ? CLUE_SECS : pickSecs;
    const endsAt = gameNow() + secs * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "ready" && describe) {
        setSecsLeft(CLUE_SECS);
        setPhase("clue");
      } else if (phase === "ready") {
        setSecsLeft(showSecs);
        setPhase("show");
      } else if (phase === "clue") {
        // ما وصل وصف: ما فيه شي يطلّعونه، نروح للون الجاي
        skipRef.current();
      } else if (phase === "show") {
        sfx.whoosh();
        setSecsLeft(pickSecs);
        setPhase("pick");
      } else reveal();
    }, 200);
    return () => clearInterval(t);
  }, [phase, index, showSecs, pickSecs, reveal, describe]);

  const next = useCallback(() => {
    if (index + 1 >= colors.length) {
      setPhase("over");
      return;
    }
    guessesRef.current = {};
    setGuesses({});
    setClue(null);
    setNextIn(AUTO_NEXT);
    setSecsLeft(READY);
    setIndex((i) => i + 1);
    setPhase("ready");
  }, [index, colors.length]);

  useEffect(() => {
    skipRef.current = next;
  }, [next]);

  // اللون الجاي يجي لحاله بعد شوي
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
      if (a.type === "color-clue" && a.rid === rid && phase === "clue" && a.from === describerId) {
        const text = String(a.text ?? "").trim().slice(0, 40);
        if (!text) return;
        setClue(text);
        sfx.whoosh();
        setSecsLeft(pickSecs);
        setPhase("pick");
        return;
      }
      if (a.type !== "color-pick" || a.rid !== rid || phase !== "pick") return;
      if (a.from === describerId) return;
      if (!players.some((p) => p.id === a.from) || guessesRef.current[a.from]) return;
      const clamp = (v: number, max: number) => Math.min(max, Math.max(0, Number(v) || 0));
      const g = { h: clamp(a.h, 360), s: clamp(a.s, 100), b: clamp(a.b, 100) };
      const ng = { ...guessesRef.current, [a.from]: g };
      guessesRef.current = ng;
      setGuesses(ng);
      sfx.pop();
      if (presentRef.current.filter((id) => id !== describerId).every((id) => ng[id])) reveal();
    });
    return () => onAction(null);
  }, [onAction, rid, phase, players, reveal, describerId, pickSecs]);

  useEffect(() => {
    const shown = phase === "reveal" || phase === "over";
    publish({
      kind: "color",
      phase,
      rid,
      index,
      total: colors.length,
      secsLeft,
      players,
      submittedIds: Object.keys(guesses),
      target: shown ? target : null,
      guesses: phase === "reveal" ? guesses : null,
      points: phase === "reveal" ? points : null,
      scores,
      describerId,
      clue,
      refs: phase === "calibrate" ? CALIBRATION_REFS : null,
    });
    // points مشتقة من guesses
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, phase, rid, index, secsLeft, guesses, scores, describerId, clue]);

  const finishGame = () => {
    const ranked = [...players].map((p) => ({ ...p, score: scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    finish({
      kind: "color",
      headline: best && best.score ? `👑 ${best.emoji} ${best.name} ${describe ? "أشطر واحد بالألوان" : "أقوى ذاكرة ألوان"} (${ar(best.score)} نقطة)` : undefined,
      teamScores,
      players: ranked.map((p) => ({ ...p, team: ctx.players.find((x) => x.id === p.id)?.team ?? "a" })),
      solo: true,
    });
  };

  const nameOf = (id: string | null) => {
    const x = players.find((y) => y.id === id);
    return x ? `${x.emoji} ${x.name}` : "";
  };
  const ranked = [...players].sort((a, b) => (points[b.id] ?? 0) - (points[a.id] ?? 0));
  const bestPts = Math.max(0, ...players.map((p) => points[p.id] ?? 0));
  const totals = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));

  return (
    <HostShell
      title="🌈 تذكّر اللون"
      code={code}
      right={
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            لون {ar(Math.min(index + 1, colors.length))} من {ar(colors.length)}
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
      {phase === "calibrate" && (
        <Calibrate
          stage={calibStage}
          calib={calib}
          onChange={setCalib}
          onEdit={() => setCalibStage("adjust")}
          onDone={startAfterCalibration}
        />
      )}

      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`لون ${ar(index + 1)}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="wow" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">ركّزوا… اللون جاي 👀</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase === "show" && (
        <div
          className="fixed inset-0 z-30 flex flex-col items-center justify-end gap-3 p-10"
          style={{ background: tv(target), color: textOn(calibrate(target, calib)) }}
        >
          {/* اللون يغطي الشاشة كلها، فزر الإيقاف هنا. لما توقف يتغطى اللون والوقت يوقف */}
          <PauseToggle className="absolute top-5 left-5" />
          <span className="font-display text-[clamp(28px,4vw,52px)]">احفظوه!</span>
          <span className="font-display text-[clamp(80px,12vw,160px)] leading-none">{ar(secsLeft)}</span>
        </div>
      )}

      {phase === "clue" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <Dallool mood="think" className="h-[190px] w-[160px]" />
          <h1 className="font-display text-[clamp(40px,5.5vw,76px)] leading-tight">{nameOf(describerId)} يشوف اللون بجواله ويوصفه… 🗣️</h1>
          <span className="rounded-full bg-white px-5 py-2 font-display text-3xl">⏱️ {ar(secsLeft)}</span>
          <button type="button" onClick={next} className="text-[16px] opacity-70">
            ⏭️ تخطّ هاللون
          </button>
          <span className="text-[15px] opacity-60">لو ما وصل وصف قبل ما يخلص الوقت، نروح للون الجاي</span>
        </div>
      )}

      {phase === "pick" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <Dallool mood="think" className="h-[190px] w-[160px]" />
          {describe ? (
            <>
              <p className="text-2xl">وصف {nameOf(describerId)}:</p>
              <h1 className="font-display text-[clamp(48px,7vw,110px)] leading-tight">«{clue ?? "…"}»</h1>
              <p className="text-2xl">طلّعوا اللون بجوالاتكم 📱</p>
            </>
          ) : (
            <h1 className="font-display text-[clamp(40px,5.5vw,76px)] leading-tight">وش كان اللون؟ طلّعوه بجوالاتكم 📱</h1>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {players.filter((p) => p.id !== describerId).map((p) => (
              <span key={p.id} className={`rounded-2xl px-4 py-2 text-xl ${guesses[p.id] ? "bg-mint" : "bg-white opacity-60"}`}>
                {p.emoji} {p.name} {guesses[p.id] ? "✅" : "⏳"}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>
              ⏱️ {ar(secsLeft)}
            </span>
            <button type="button" onClick={reveal} className="rounded-full bg-white px-5 py-3 font-medium">
              اكشف الحين
            </button>
          </div>
        </div>
      )}

      {phase === "reveal" && (
        <div className="anim-in flex flex-1 flex-wrap items-start justify-center gap-8">
          <div className="flex flex-col items-center gap-3">
            <span className="font-display text-3xl">{describe && clue ? `«${clue}»` : "اللون الصح"}</span>
            <div
              className="pop-in grid h-[260px] w-[260px] place-items-center rounded-[36px] border-[6px] border-white shadow-[0_8px_0_rgba(59,36,24,0.15)]"
              style={{ background: tv(target) }}
            />
            <button
              type="button"
              onClick={next}
              className="mt-2 rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              {index + 1 >= colors.length ? "النتيجة 🏆" : "اللون الجاي ←"}
            </button>
            <span className="opacity-70">يكمل لحاله بعد {ar(nextIn)}</span>
          </div>
          <div className="grid min-w-[320px] max-w-[880px] flex-1 grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
            {ranked.map((p, i) => {
              const g = guesses[p.id];
              const pts = points[p.id] ?? 0;
              const top = g && pts === bestPts && bestPts > 0;
              return (
                <div
                  key={p.id}
                  className={`pop-in flex flex-col overflow-hidden rounded-[24px] bg-white ${top ? "ring-[5px] ring-saffron" : ""}`}
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  <div
                    className="grid h-24 place-items-center"
                    style={g ? { background: tv(g) } : { background: "repeating-linear-gradient(45deg,#f3e6d1 0 12px,#fff6e9 12px 24px)" }}
                  >
                    {!g && <span className="text-lg">{p.id === describerId ? "🗣️ الواصف" : "ما اختار 😴"}</span>}
                  </div>
                  <div className="flex flex-col gap-0.5 p-3">
                    <span className="text-xl font-medium">
                      {top ? "👑 " : ""}
                      {p.emoji} {p.name}
                    </span>
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-3xl">{ar(pts)}</span>
                      {g && <span className="text-[15px] opacity-80">{verdict(pts)}</span>}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين أقوى ذاكرة ألوان؟ 🏆</h1>
          <div className="flex w-full max-w-[640px] flex-col gap-2">
            {totals.map((p, i) => (
              <div key={p.id} className={`flex items-center justify-between rounded-[20px] px-5 py-3 text-2xl ${i === 0 ? "bg-saffron" : "bg-white"}`}>
                <span className="font-medium">
                  {["🥇", "🥈", "🥉"][i] ?? ""} {p.emoji} {p.name}
                </span>
                <span className="font-display text-3xl">
                  {ar(scores[p.id] ?? 0)}
                </span>
              </div>
            ))}
          </div>
          <span className="opacity-70">{colorsWord(colors.length)}، وكل لون من ١٠</span>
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

/** مطابقة ألوان التلفزيون مع الجوالات قبل اللعب */
function Calibrate({
  stage,
  calib,
  onChange,
  onEdit,
  onDone,
}: {
  stage: "loading" | "confirm" | "adjust";
  calib: Calibration;
  onChange: (c: Calibration) => void;
  onEdit: () => void;
  onDone: (save: boolean) => void;
}) {
  const swatches = (
    <div className="flex flex-wrap justify-center gap-5">
      {CALIBRATION_REFS.map((c, i) => (
        <div key={i} className="flex flex-col items-center gap-2">
          <div className="h-[clamp(120px,16vw,220px)] w-[clamp(120px,16vw,220px)] rounded-[32px] border-[6px] border-white shadow-[0_8px_0_rgba(59,36,24,0.12)]" style={{ background: css(calibrate(c, calib)) }} />
          <span className="font-display text-2xl">{["١", "٢", "٣"][i]}</span>
        </div>
      ))}
    </div>
  );
  if (stage === "loading")
    return (
      <div className="flex flex-1 items-center justify-center">
        <p className="text-2xl">لحظة… 🎨</p>
      </div>
    );
  if (stage === "confirm")
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <h1 className="font-display text-[clamp(34px,4.4vw,64px)] leading-tight">الألوان هنا نفس اللي بجوالاتكم؟ 👀</h1>
        <p className="text-2xl">قارنوا كل مربع بالتلفزيون مع نفس الرقم بالجوال</p>
        {swatches}
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => onDone(false)} className="rounded-[18px] bg-cardamom px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_#2c7a37]">
            ✅ نفسها، يلا نلعب
          </button>
          <button type="button" onClick={onEdit} className="rounded-[18px] bg-white px-8 py-3 font-display text-3xl">
            ✏️ لا، نعدّلها
          </button>
        </div>
        <p className="text-lg opacity-70">غيّرتوا الشاشة أو إعداداتها؟ عدّلوها مرة ثانية</p>
      </div>
    );
  const row = (label: string, ends: [string, string], key: keyof Calibration, min: number, max: number, step: number) => (
    <div className="flex flex-col gap-1">
      <span className="text-xl font-bold">{label}</span>
      <div className="flex items-center gap-3">
        <span className="w-16 text-center text-lg">{ends[0]}</span>
        <button
          type="button"
          aria-label={`${label}: ${ends[0]}`}
          onClick={() => onChange({ ...calib, [key]: Math.max(min, Math.round((calib[key] - step) * 100) / 100) })}
          className="h-12 w-12 rounded-full bg-white font-display text-3xl"
        >
          −
        </button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={calib[key]}
          aria-label={label}
          onChange={(e) => onChange({ ...calib, [key]: Number(e.target.value) })}
          className="h-3 flex-1 accent-shemagh"
        />
        <button
          type="button"
          aria-label={`${label}: ${ends[1]}`}
          onClick={() => onChange({ ...calib, [key]: Math.min(max, Math.round((calib[key] + step) * 100) / 100) })}
          className="h-12 w-12 rounded-full bg-white font-display text-3xl"
        >
          +
        </button>
        <span className="w-16 text-center text-lg">{ends[1]}</span>
      </div>
    </div>
  );
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <h1 className="font-display text-[clamp(30px,3.6vw,54px)] leading-tight">نطابق ألوان التلفزيون مع جوالاتكم 🎨</h1>
      <p className="max-w-[900px] text-xl">كل شاشة تطلّع الألوان بطريقتها. حرّكوا الأزرار لين تصير المربعات هنا نفس اللي بالجوال، وبنحفظها بحسابك للمرات الجاية.</p>
      {swatches}
      <div className="flex w-full max-w-[760px] flex-col gap-3">
        {row("السطوع", ["أغمق", "أفتح"], "bri", 0.4, 1.8, 0.02)}
        {row("قوة اللون", ["باهت", "زاهي"], "sat", 0.4, 1.8, 0.02)}
        {row("درجة اللون", ["◀", "▶"], "hue", -40, 40, 3)}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => onDone(true)} className="rounded-[18px] bg-cardamom px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_#2c7a37]">
          ✅ صارت نفسها، احفظ وابدأ
        </button>
        <button type="button" onClick={() => onChange(NO_CALIBRATION)} className="rounded-[18px] bg-white px-6 py-3 text-xl font-medium">
          ↺ رجّع الأصل
        </button>
        <button type="button" onClick={() => onDone(false)} className="rounded-[18px] bg-white px-6 py-3 text-xl font-medium">
          تخطّ بدون حفظ
        </button>
      </div>
    </div>
  );
}
