"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { confirmEnd } from "@/components/Dialogs";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import UnoCard, { UnoBack } from "@/components/UnoCard";
import { gameNow } from "@/lib/clock";
import { type GameOptions, opt } from "@/lib/options";
import { type PlayerAction, type UnoState, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import { COLOR_HEX, COLOR_NAMES, UnoTable, cardsText, shuffle } from "@/lib/uno";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const TITLE = "🃏 أونو قعدة";

type Engine = {
  t: UnoTable;
  rid: string;
  roundNo: number;
  starter: number;
  endsAt: number | null;
  turnSeq: number;
  phase: UnoState["phase"];
  handPts: Record<string, number> | null;
  scores: Record<string, number>;
};

/** أونو قعدة: أوراق كل لاعب بجواله، والكومة والدور على التلفزيون */
export default function UnoHost({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const { onAction, publish, finish, sendPrivate } = ctx;
  const [setup] = useState(() => ({
    gameId: `${code}-${Date.now().toString(36)}`,
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
    target: opt("uno", options, "target"),
    secs: opt("uno", options, "seconds"),
    // الكومة ١٠٨ ورقة: لو اللاعبين كثير نقلّل عشان يبقى شي بالكومة
    hand: Math.min(opt("uno", options, "hand"), Math.floor(90 / Math.max(2, ctx.players.length))),
    rules: {
      stacking: opt("uno", options, "stacking") === 1,
      drawUntil: opt("uno", options, "drawUntil") === 1,
      callOn: opt("uno", options, "call") === 1,
    },
  }));
  const { gameId, players, target, secs, rules, hand } = setup;
  const eng = useRef<Engine | null>(null);
  const [view, setView] = useState<UnoState | null>(null);
  const [secsLeft, setSecsLeft] = useState<number | null>(null);

  const nameOf = useCallback(
    (id: string | null) => {
      const p = players.find((x) => x.id === id);
      return p ? `${p.emoji} ${p.name}` : "";
    },
    [players],
  );

  /** بعد كل تغيير: العدّاد، نهاية الجولة، النشر، وأوراق كل واحد */
  const push = useCallback(() => {
    const e = eng.current;
    if (!e) return;
    const t = e.t;
    if (t.turnSeq !== e.turnSeq) {
      e.turnSeq = t.turnSeq;
      e.endsAt = secs ? gameNow() + secs * 1000 : null;
    }
    if (t.winner && e.phase === "play") {
      const handPts = t.handPoints();
      const total = Object.values(handPts).reduce((a, b) => a + b, 0);
      e.scores = { ...e.scores, [t.winner]: (e.scores[t.winner] ?? 0) + total };
      e.handPts = handPts;
      e.endsAt = null;
      e.phase = target === 0 || e.scores[t.winner] >= target ? "over" : "roundover";
      sfx.win();
    }
    const reveal = e.phase !== "play";
    setView({
      kind: "uno",
      phase: e.phase,
      gameId,
      rid: e.rid,
      roundNo: e.roundNo,
      players,
      order: t.order,
      dir: t.dir,
      turn: t.turn,
      counts: Object.fromEntries(players.map((p) => [p.id, t.hands[p.id]?.length ?? 0])),
      top: t.top,
      color: t.color,
      pile: t.deck.length,
      pending: t.pending,
      drew: t.drew,
      last: t.last,
      exposed: t.exposed,
      called: t.called,
      secsLeft: null,
      stacking: rules.stacking,
      target,
      scores: e.scores,
      winner: t.winner,
      handPts: reveal ? e.handPts : null,
      hands: reveal ? t.hands : null,
    });
    for (const p of players) sendPrivate(p.id, { kind: "uno-hand", rid: e.rid, hand: t.hands[p.id] ?? [], drawn: t.drew === p.id ? t.drawn : null });
  }, [players, gameId, rules, target, secs, sendPrivate]);

  const deal = useCallback(
    (prev: Engine | null) => {
      const order = prev?.t.order ?? shuffle(players.map((p) => p.id));
      const starter = prev ? (prev.starter + 1) % order.length : 0;
      const roundNo = (prev?.roundNo ?? 0) + 1;
      const t = new UnoTable(order, starter, rules, (id) => nameOf(id), prev?.t.seq ?? 0, hand);
      eng.current = {
        t,
        rid: `${gameId}-r${roundNo}`,
        roundNo,
        starter,
        // أول دور ياخذ ثلاث ثواني زيادة للافتة
        endsAt: secs ? gameNow() + (secs + 3) * 1000 : null,
        turnSeq: t.turnSeq,
        phase: "play",
        handPts: null,
        scores: prev?.scores ?? Object.fromEntries(players.map((p) => [p.id, 0])),
      };
      sfx.whoosh();
      push();
    },
    [players, gameId, secs, rules, hand, nameOf, push],
  );

  // أول توزيع
  useEffect(() => {
    if (!eng.current) deal(null);
  }, [deal]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      const e = eng.current;
      if (!e || !a.type.startsWith("uno-") || !players.some((p) => p.id === a.from)) return;
      if (!("rid" in a) || a.rid !== e.rid || e.phase !== "play") return;
      const t = e.t;
      let ok = false;
      if (a.type === "uno-call") ok = t.callOne(a.from);
      else if (a.type === "uno-catch") {
        ok = t.catchOne(a.from, a.target);
        if (ok) sfx.buzz();
      } else if (a.type === "uno-play") {
        ok = t.play(a.from, a.card, a.color, !!a.call);
        if (ok) sfx.pop();
      } else if (a.type === "uno-draw") {
        const n = t.pending;
        ok = t.draw(a.from);
        if (ok) (n ? sfx.wrong : sfx.pop)();
      } else if (a.type === "uno-keep") ok = t.keep(a.from);
      if (ok) push();
    });
    return () => onAction(null);
  }, [onAction, players, push]);

  // وقت الدور: لو خلص يسحب ويروح الدور
  useEffect(() => {
    if (!secs) return;
    const iv = setInterval(() => {
      const e = eng.current;
      if (!e || e.phase !== "play" || e.endsAt === null) {
        setSecsLeft(null);
        return;
      }
      const left = Math.max(0, Math.ceil((e.endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      e.t.timeout();
      push();
    }, 250);
    return () => clearInterval(iv);
  }, [secs, push]);

  // الوقت يمشي بالحالة المنشورة
  useEffect(() => {
    if (view) publish({ ...view, secsLeft });
  }, [view, secsLeft, publish]);

  const skipTurn = () => {
    const e = eng.current;
    if (!e || e.phase !== "play") return;
    e.t.timeout();
    if (e.t.last) e.t.last = { ...e.t.last, text: e.t.last.text.replace("خلص وقته ⏱️", "تعدّاه الدور من الشاشة ⏭️") };
    push();
  };

  const finishGame = () => {
    const sc = eng.current?.scores ?? {};
    const ranked = players.map((x) => ({ ...x, team: "a" as const, score: sc[x.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    finish({
      kind: "uno",
      headline: best ? `👑 ${best.emoji} ${best.name} ملك الأوراق` : undefined,
      teamScores: { a: 0, b: 0 },
      players: ranked,
      solo: true,
    });
  };

  const right = (
    <span className="flex items-center gap-2">
      {view && (
        <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
          {target ? `جولة ${ar(view.roundNo)} · الهدف ${ar(target)}` : "جولة وحدة"}
        </span>
      )}
      {view?.phase === "play" && (
        <button type="button" onClick={skipTurn} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
          ⏭️ تخطّ الدور
        </button>
      )}
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        ننهيها ⏹️
      </button>
    </span>
  );

  if (!view) return <HostShell title={TITLE} code={code} right={right} wide>{null}</HostShell>;
  const s = view;
  const seats = s.order.map((id) => players.find((p) => p.id === id)!).filter(Boolean);

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      <RoundSplash key={s.rid} text={target ? `جولة ${ar(s.roundNo)}` : "يلا! 🃏"} />
      {/* اللاعبين بترتيب اللعب */}
      <div className="flex flex-wrap items-stretch justify-center gap-2.5">
        {seats.map((p) => {
          const mine = s.turn === p.id && s.phase === "play";
          const n = s.counts[p.id] ?? 0;
          return (
            <div
              key={p.id}
              className={`flex min-w-[150px] flex-col items-center gap-1 rounded-[20px] px-4 py-2.5 transition ${mine ? "scale-105 bg-saffron ring-4 ring-coffee" : "bg-white"} ${s.winner === p.id ? "bg-mint" : ""}`}
            >
              <span className="text-xl font-bold">
                {p.emoji} {p.name}
              </span>
              <span className="flex items-center gap-1 text-lg" aria-label={cardsText(n)}>
                <span className="inline-flex">
                  {Array.from({ length: Math.min(n, 8) }, (_, i) => (
                    <UnoBack key={i} w={18} bare className={`border-2 !shadow-none ${i ? "-ms-3" : ""}`} />
                  ))}
                </span>
                <b className="font-display text-2xl">{ar(n)}</b>
              </span>
              {target > 0 && <span className="text-[15px] opacity-70">⭐ {ar(s.scores[p.id] ?? 0)}</span>}
              {s.exposed === p.id && <span className="pop-in rounded-full bg-shemagh px-3 text-white">نسي يقول «باقي وحدة»! 👀</span>}
              {s.called.includes(p.id) && n === 1 && <span className="pop-in rounded-full bg-coffee px-3 text-paper">باقي وحدة! ☝️</span>}
            </div>
          );
        })}
      </div>

      {s.phase === "play" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <div className="flex items-center gap-[clamp(24px,5vw,80px)]">
            <div className="flex flex-col items-center gap-2">
              <UnoBack w={130} />
              <span className="text-lg opacity-70">الكومة: {ar(s.pile)}</span>
            </div>
            <div className="relative flex flex-col items-center gap-2">
              <div className="rounded-[28px] p-3 transition" style={{ background: COLOR_HEX[s.color] }}>
                <UnoCard key={s.top.id} card={s.top} chosen={s.color} w={170} className="pop-in" />
              </div>
              <span className="font-display text-2xl" style={{ color: COLOR_HEX[s.color] }}>
                اللون: {COLOR_NAMES[s.color]}
              </span>
            </div>
            <div className="flex flex-col items-center gap-2 text-center">
              <span className="font-display text-6xl" aria-label={s.dir === 1 ? "الدور مع الترتيب" : "الدور معكوس"}>
                {s.dir === 1 ? "⬅️" : "➡️"}
              </span>
              <span className="text-lg opacity-70">{s.dir === 1 ? "مع الترتيب" : "معكوس"}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="rounded-[20px] bg-coffee px-6 py-2 font-display text-4xl text-paper">الدور على {nameOf(s.turn)}</span>
            {secsLeft !== null && (
              <span className={`rounded-full px-5 py-2 font-display text-4xl ${secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(secsLeft)}</span>
            )}
          </div>
          {s.pending > 0 && (
            <p className="pop-in rounded-[20px] bg-shemagh px-6 py-2 font-display text-4xl text-white">
              عليه يسحب {cardsText(s.pending)}… إلا لو رد بـ+٢ أو +٤ 😈
            </p>
          )}
          {s.drew && <p className="text-2xl">سحب ورقة تنلعب… يلعبها ولا يخليها؟ 🤔</p>}
          {s.last && (
            <p key={s.last.seq} className="pop-in text-center text-[clamp(20px,2.2vw,30px)]">
              {nameOf(s.last.by)} {s.last.text}
            </p>
          )}
        </div>
      )}

      {s.phase !== "play" && s.winner && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="wow" className="h-[150px] w-[128px]" />
          <h1 className="font-display text-5xl">{nameOf(s.winner)} خلّص أوراقه! 🎉</h1>
          <p className="text-2xl">ياخذ نقاط أوراق الباقين: +{ar(Object.values(s.handPts ?? {}).reduce((a, b) => a + b, 0))}</p>
          <div className="flex w-full max-w-[980px] flex-col gap-2">
            {[...seats]
              .sort((a, b) => (s.scores[b.id] ?? 0) - (s.scores[a.id] ?? 0))
              .map((p, i) => (
                <div key={p.id} className={`flex flex-wrap items-center gap-3 rounded-[20px] px-5 py-2.5 ${i === 0 ? "bg-saffron" : "bg-white"}`}>
                  <span className="min-w-[180px] text-2xl font-medium">
                    {p.emoji} {p.name}
                  </span>
                  <span className="flex flex-1 flex-wrap gap-1">
                    {(s.hands?.[p.id] ?? []).map((c) => (
                      <UnoCard key={c.id} card={c} w={34} />
                    ))}
                    {!(s.hands?.[p.id] ?? []).length && <span className="text-xl">خلّص 🏁</span>}
                  </span>
                  <span className="text-lg opacity-70">أوراقه {ar(s.handPts?.[p.id] ?? 0)}</span>
                  <span className="min-w-[80px] text-end font-display text-4xl">{ar(s.scores[p.id] ?? 0)}</span>
                </div>
              ))}
          </div>
          <p className="text-lg opacity-70">الرقم بقيمته · ⊘ ⇄ +٢ بـ٢٠ · الملوّنة بـ٥٠</p>
          {s.phase === "roundover" ? (
            <button
              type="button"
              onClick={() => deal(eng.current)}
              className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              الجولة الجاية ←
            </button>
          ) : (
            <button
              type="button"
              onClick={finishGame}
              className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              النتيجة 🏆
            </button>
          )}
        </div>
      )}
    </HostShell>
  );
}
