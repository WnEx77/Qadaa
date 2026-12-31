"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import { editDistance, matches, normalizeAnswer } from "@/lib/answer-match";
import { type GameOptions, opt } from "@/lib/options";
import { type PasswordState, type PlayerAction, type TeamId, ar } from "@/lib/room";
import { markSeenIds, unseenFirst } from "@/lib/seen";
import { sfx } from "@/lib/sound";
import { tabooCards } from "@/lib/wordbank";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const TITLE = "🔑 كلمة السر";
/** نقاط أول تلميحة، وكم تنقص مع كل تلميحة، وأقلها */
const START = 10;
const STEP = 2;
const MIN = 2;
/** بعد كذا تلميحة بدون ما أحد يقطفها: تنكشف الكلمة */
const MAX_CLUES = 10;

const other = (t: TeamId): TeamId => (t === "a" ? "b" : "a");

/** جذر تقريبي: بدون «ال» ونهايات الجمع والتأنيث (سيارات/سيارة/السيارة كلها «سيار») */
const stem = (w: string) => {
  let s = normalizeAnswer(w).replace(/^(وال|بال|فال|كال|لل|ال)/, "");
  s = s.replace(/(ات|ين|ون|ان|يه|ه|ي)$/, "");
  return s;
};

/** تلميحة من كلمة وحدة، وما فيها الكلمة نفسها ولا جزء منها */
export function clueProblem(text: string, word: string): string | null {
  const t = text.trim();
  if (!t) return "اكتب تلميحة";
  if (/\s/.test(t)) return "كلمة وحدة بس، بدون مسافات";
  const c = stem(t);
  const parts = word.split(/\s+/).map(stem).filter((p) => p.length >= 3);
  const near = (a: string, b: string) => a === b || (a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a)));
  if (matches(t, [word]) || parts.some((p) => near(c, p) || (p.length >= 4 && editDistance(c, p) <= 1)))
    return "التلميحة فيها الكلمة نفسها 😅";
  return null;
}

/** كلمات بالصعوبة المختارة (٠ = مخلوطة). لو ما كفت نكمّل من الأقرب لها */
function pickWords(level: number, count: number): string[] {
  const cards = tabooCards();
  const lv = (c: { difficulty?: number }) => c.difficulty ?? 1;
  const ordered = level
    ? [...cards].sort((a, b) => Math.abs(lv(a) - level) - Math.abs(lv(b) - level))
    : cards;
  const exact = level ? ordered.filter((c) => lv(c) === level) : ordered;
  const pool = exact.length >= count ? exact : ordered.slice(0, Math.max(count, exact.length));
  return unseenFirst("password", pool.map((c) => c.word), (w) => w).slice(0, count);
}

/** كلمة السر (مثل Password): واحد من كل فريق يلمّح بكلمة وحدة، وأسرع فريق يقطفها */
export default function PasswordHost({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const { onAction, publish, finish, sendPrivate } = ctx;
  const [setup] = useState(() => ({
    secs: opt("password", options, "seconds"),
    words: pickWords(opt("password", options, "level"), opt("password", options, "count")),
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team })),
    teams: ctx.teams.map((t) => ({ id: t.id, name: t.name, emoji: t.emoji })),
  }));
  const { secs, words, players, teams } = setup;
  const total = words.length;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<PasswordState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [turn, setTurn] = useState<TeamId>("a");
  const [clues, setClues] = useState<PasswordState["clues"]>([]);
  const [worth, setWorth] = useState(START);
  const [scores, setScores] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const [winner, setWinner] = useState<TeamId | null>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const word = words[index] ?? "";
  const rid = `${code}-p${index}`;

  /** كم مرة غلط كل فريق بهالكلمة: كل غلطة يتغير الملمّح (لو فيه أحد ما شاف الكلمة يخمّن) */
  const [rot, setRot] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
  const roster = (t: TeamId) => players.filter((p) => p.team === t).sort((x, y) => x.id.localeCompare(y.id));
  /** الملمّحين اللي مرّوا بهالكلمة (آخرهم الحالي). يبقى واحد على الأقل يخمّن */
  const seenBy = (t: TeamId) => {
    const list = roster(t);
    if (!list.length) return [];
    const n = Math.min(rot[t], Math.max(0, list.length - 2));
    return Array.from({ length: n + 1 }, (_, j) => list[(index + j) % list.length].id);
  };
  const seen: Record<TeamId, string[]> = { a: seenBy("a"), b: seenBy("b") };
  const givers: Record<TeamId, string | null> = { a: seen.a.at(-1) ?? null, b: seen.b.at(-1) ?? null };

  const st = useRef({ phase, turn, clues, worth, givers, seen });
  useEffect(() => {
    st.current = { phase, turn, clues, worth, givers, seen };
  });

  useEffect(() => {
    if (word) markSeenIds("password", [word]);
  }, [word]);

  // الكلمة لملمّحين الفريقين بس
  useEffect(() => {
    for (const t of ["a", "b"] as TeamId[]) {
      const g = givers[t];
      if (g) sendPrivate(g, { kind: "pw-word", rid, word });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rid, word, givers.a, givers.b, sendPrivate]);

  const win = useCallback((t: TeamId) => {
    if (st.current.phase !== "guess" && st.current.phase !== "clue") return;
    st.current.phase = "reveal";
    setWinner(t);
    setScores((s) => ({ ...s, [t]: s[t] + st.current.worth }));
    sfx.correct();
    setPhase("reveal");
  }, []);

  /** الفريق اللي عليه الدور غلط أو خلص وقته: الدور للثاني */
  const miss = useCallback(() => {
    const { phase: p, turn: t, clues: c } = st.current;
    if (p !== "guess" && p !== "clue") return;
    sfx.wrong();
    if (c.length >= MAX_CLUES) {
      st.current.phase = "reveal";
      setWinner(null);
      setPhase("reveal");
      return;
    }
    st.current.phase = "clue";
    setWorth((w) => Math.max(MIN, w - STEP));
    // المرة الجاية اللي يجي دور هالفريق، يلمّح واحد ثاني منهم
    setRot((r) => ({ ...r, [t]: r[t] + 1 }));
    setTurn(other(t));
    setRejected(null);
    setSecsLeft(secs);
    setPhase("clue");
  }, [secs]);

  // العدّاد
  useEffect(() => {
    if (phase !== "ready" && phase !== "clue" && phase !== "guess") return;
    const s = phase === "ready" ? READY : secs;
    const endsAt = gameNow() + s * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "ready") {
        setSecsLeft(secs);
        setPhase("clue");
      } else miss();
    }, 200);
    return () => clearInterval(t);
  }, [phase, index, turn, clues.length, secs, miss]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      const me = players.find((p) => p.id === a.from);
      if (!me) return;
      const { phase: p, turn: t, givers: g, seen: sn } = st.current;
      if (a.type === "pw-clue" && a.rid === rid && p === "clue" && a.from === g[t]) {
        const text = String(a.text ?? "").trim().slice(0, 24);
        const bad = clueProblem(text, word);
        if (bad) {
          setRejected(bad);
          return;
        }
        st.current.phase = "guess";
        setRejected(null);
        setClues((c) => [...c, { team: t, text, guess: null }]);
        sfx.pop();
        setSecsLeft(secs);
        setPhase("guess");
      }
      if (a.type === "pw-guess" && a.rid === rid && p === "guess" && me.team === t && !sn[t].includes(a.from)) {
        const text = String(a.text ?? "").trim().slice(0, 40);
        if (!text) return;
        const ok = matches(text, [word]);
        setClues((c) => c.map((x, i) => (i === c.length - 1 ? { ...x, guess: text, ok } : x)));
        if (ok) win(t);
        else miss();
      }
    });
    return () => onAction(null);
  }, [onAction, players, rid, word, secs, win, miss]);

  const next = () => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    const n = index + 1;
    setIndex(n);
    setTurn(n % 2 === 0 ? "a" : "b");
    setRot({ a: 0, b: 0 });
    setClues([]);
    setWorth(START);
    setWinner(null);
    setRejected(null);
    setSecsLeft(READY);
    setPhase("ready");
  };

  useEffect(() => {
    publish({
      kind: "password",
      phase,
      rid,
      index,
      total,
      secsLeft,
      turn,
      givers,
      seen,
      teams,
      players,
      clues,
      worth,
      scores,
      word: phase === "reveal" || phase === "over" ? word : null,
      winner,
      rejected,
    });
    // givers مشتق من index
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, phase, rid, index, total, secsLeft, turn, rot, teams, players, clues, worth, scores, word, winner, rejected]);

  const finishGame = () =>
    finish({
      kind: "password",
      teamScores: scores,
      players: players.map((p) => ({ name: p.name, emoji: p.emoji, team: p.team, score: scores[p.team] })),
    });

  const teamName = (t: TeamId) => {
    const x = teams.find((y) => y.id === t);
    return x ? `${x.emoji} ${x.name}` : "";
  };
  const nameOf = (id: string | null) => {
    const x = players.find((y) => y.id === id);
    return x ? `${x.emoji} ${x.name}` : "";
  };

  const right = (
    <span className="flex items-center gap-2">
      <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
        كلمة {ar(Math.min(index + 1, total))} من {ar(total)}
      </span>
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        ننهيها ⏹️
      </button>
    </span>
  );

  if (!word) return null;
  const scoreBar = (
    <div className="flex flex-wrap gap-3">
      {(["a", "b"] as TeamId[]).map((t) => (
        <span
          key={t}
          className={`rounded-[20px] px-5 py-2 font-display text-2xl ${phase !== "reveal" && phase !== "over" && turn === t ? "bg-saffron ring-4 ring-coffee" : "bg-white"}`}
        >
          {teamName(t)} – {ar(scores[t])}
        </span>
      ))}
    </div>
  );
  const clueList = (
    <div className="flex flex-wrap gap-3">
      {clues.map((c, i) => (
        <div key={i} className={`pop-in flex flex-col items-center rounded-[22px] px-5 py-3 ${c.team === "a" ? "bg-saffron/70" : "bg-mint"}`}>
          <span className="font-display text-[clamp(28px,3vw,46px)]">{c.text}</span>
          <span className="text-base opacity-80">
            {teams.find((x) => x.id === c.team)?.emoji} {c.guess ? `خمّنوا: ${c.guess} ${c.ok ? "✅" : "❌"}` : ""}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`كلمة ${ar(index + 1)}`} sub={`يبدأ ${teamName(turn)}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="think" className="h-[190px] w-[160px]" />
            <h1 className="font-display text-[clamp(34px,4.6vw,64px)] leading-tight">
              {nameOf(givers.a)} و{nameOf(givers.b)} يشوفون الكلمة بجوالاتهم 🤫
            </h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {(phase === "clue" || phase === "guess") && (
        <div className="anim-in flex min-h-0 flex-1 flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {scoreBar}
            <span className={`rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-5">
            <p className="text-[clamp(22px,2.2vw,32px)]">
              هالكلمة تسوى <b className="rounded-xl bg-saffron px-3">{ar(worth)} نقاط</b>
            </p>
            <h1 className="font-display text-[clamp(34px,4.4vw,64px)] leading-tight">
              {phase === "clue" ? (
                <>
                  {nameOf(givers[turn])} يكتب تلميحة لـ{teamName(turn)} ✍️
                </>
              ) : (
                <>{teamName(turn)} يخمّنون من جوالاتهم 🤔</>
              )}
            </h1>
            {rejected && phase === "clue" && <p className="self-start rounded-2xl bg-rose px-4 py-2 text-xl">تلميحة مرفوضة: {rejected}</p>}
            {clues.length > 0 ? clueList : <p className="text-xl opacity-60">التلميحات تطلع هنا، ويشوفها الفريقين 👀</p>}
          </div>
          {phase === "guess" && (
            <div className="flex flex-wrap gap-3">
              <span className="self-center text-lg opacity-70">قالوها بصوت؟</span>
              <button type="button" onClick={() => win(turn)} className="rounded-[18px] bg-cardamom px-6 py-3 font-display text-2xl text-white">
                ✅ صح
              </button>
              <button type="button" onClick={miss} className="rounded-[18px] bg-white px-6 py-3 font-display text-2xl">
                ❌ غلط
              </button>
            </div>
          )}
        </div>
      )}

      {phase === "reveal" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <Dallool mood={winner ? "happy" : "think"} className="h-[160px] w-[136px]" />
          <p className="text-2xl">كلمة السر</p>
          <h1 className="font-display text-[clamp(48px,7vw,96px)] text-shemagh">{word}</h1>
          <p className="font-display text-3xl">{winner ? `${teamName(winner)} جابوها! +${ar(worth)} 🎉` : "محد جابها 😅"}</p>
          {clueList}
          {scoreBar}
          <button type="button" onClick={next} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
            {index + 1 >= total ? "النتيجة 🏆" : "الكلمة الجاية ←"}
          </button>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">
            {scores.a === scores.b ? "تعادل! 🤝" : `${teamName(scores.a > scores.b ? "a" : "b")} فازوا 🏆`}
          </h1>
          {scoreBar}
          <button type="button" onClick={finishGame} className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]">
            النتيجة 🏆
          </button>
        </div>
      )}
    </HostShell>
  );
}
