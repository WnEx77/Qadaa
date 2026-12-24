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
import { COLOR_HEX, COLOR_NAMES, UNO_COLORS, type UnoCard as Card, type UnoColor, canPlay, cardLabel, cardPoints, makeDeck, shuffle } from "@/lib/uno";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const TITLE = "🃏 أونو قعدة";
const HAND = 7;

type Engine = {
  rid: string;
  roundNo: number;
  order: string[];
  starter: number;
  dir: 1 | -1;
  turn: string;
  hands: Record<string, Card[]>;
  deck: Card[];
  discard: Card[];
  color: UnoColor;
  pending: number;
  drew: string | null;
  drawn: string | null;
  last: UnoState["last"];
  seq: number;
  exposed: string | null;
  called: string[];
  endsAt: number | null;
  phase: UnoState["phase"];
  winner: string | null;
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
    stacking: opt("uno", options, "stacking") === 1,
    drawUntil: opt("uno", options, "drawUntil") === 1,
    callOn: opt("uno", options, "call") === 1,
  }));
  const { gameId, players, target, secs, stacking, drawUntil, callOn } = setup;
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

  /** ننشر الحالة للشاشة والجوالات، ونرسل لكل واحد أوراقه */
  const push = useCallback(() => {
    const e = eng.current;
    if (!e) return;
    const top = e.discard[e.discard.length - 1];
    const counts = Object.fromEntries(players.map((p) => [p.id, e.hands[p.id]?.length ?? 0]));
    const reveal = e.phase !== "play";
    setView({
      kind: "uno",
      phase: e.phase,
      gameId,
      rid: e.rid,
      roundNo: e.roundNo,
      players,
      order: e.order,
      dir: e.dir,
      turn: e.turn,
      counts,
      top,
      color: e.color,
      pile: e.deck.length,
      pending: e.pending,
      drew: e.drew,
      last: e.last,
      exposed: e.exposed,
      called: e.called,
      secsLeft: null,
      stacking,
      target,
      scores: e.scores,
      winner: e.winner,
      handPts: reveal ? e.handPts : null,
      hands: reveal ? e.hands : null,
    });
    for (const p of players) sendPrivate(p.id, { kind: "uno-hand", rid: e.rid, hand: e.hands[p.id] ?? [], drawn: e.drew === p.id ? e.drawn : null });
  }, [players, gameId, stacking, target, sendPrivate]);

  const say = (e: Engine, by: string, text: string, card: Card | null = null) => {
    e.seq += 1;
    e.last = { by, text, card, seq: e.seq };
  };

  /** يسحب من الكومة، ولو خلصت نخلط الأوراق اللي تحت ورقة الكومة */
  const drawCards = (e: Engine, id: string, n: number): Card[] => {
    const got: Card[] = [];
    for (let i = 0; i < n; i++) {
      if (!e.deck.length) {
        const top = e.discard.pop()!;
        e.deck = shuffle(e.discard);
        e.discard = [top];
        if (!e.deck.length) break;
      }
      got.push(e.deck.pop()!);
    }
    e.hands[id] = [...(e.hands[id] ?? []), ...got];
    if (e.hands[id].length > 1) e.called = e.called.filter((x) => x !== id);
    return got;
  };

  const nextId = (e: Engine, from: string, steps = 1) => {
    const n = e.order.length;
    const i = e.order.indexOf(from);
    return e.order[(((i + e.dir * steps) % n) + n) % n];
  };

  const passTurn = (e: Engine, steps = 1) => {
    e.turn = nextId(e, e.turn, steps);
    e.drew = null;
    e.drawn = null;
    e.endsAt = secs ? gameNow() + secs * 1000 : null;
  };

  const deal = useCallback(
    (prev: Engine | null) => {
      const order = prev?.order ?? shuffle(players.map((p) => p.id));
      const starter = prev ? (prev.starter + 1) % order.length : 0;
      let deck = shuffle(makeDeck());
      const hands: Record<string, Card[]> = {};
      for (const id of order) hands[id] = deck.splice(0, HAND);
      // أول ورقة على الكومة: رقم (الحركات ترجع تحت)
      let first = deck.pop()!;
      while (first.kind !== "num") {
        deck = [first, ...deck];
        first = deck.pop()!;
      }
      const roundNo = (prev?.roundNo ?? 0) + 1;
      eng.current = {
        rid: `${gameId}-r${roundNo}`,
        roundNo,
        order,
        starter,
        dir: 1,
        turn: order[starter],
        hands,
        deck,
        discard: [first],
        color: first.color!,
        pending: 0,
        drew: null,
        drawn: null,
        last: null,
        seq: prev?.seq ?? 0,
        exposed: null,
        called: [],
        endsAt: secs ? gameNow() + (secs + 3) * 1000 : null,
        phase: "play",
        winner: null,
        handPts: null,
        scores: prev?.scores ?? Object.fromEntries(players.map((p) => [p.id, 0])),
      };
      sfx.whoosh();
      push();
    },
    [players, gameId, secs, push],
  );

  // أول توزيع
  useEffect(() => {
    if (!eng.current) deal(null);
  }, [deal]);

  const endRound = (e: Engine, winner: string) => {
    const handPts: Record<string, number> = {};
    let total = 0;
    for (const id of e.order) {
      handPts[id] = (e.hands[id] ?? []).reduce((s, c) => s + cardPoints(c), 0);
      total += handPts[id];
    }
    e.scores = { ...e.scores, [winner]: (e.scores[winner] ?? 0) + total };
    e.winner = winner;
    e.handPts = handPts;
    e.endsAt = null;
    e.drew = null;
    e.exposed = null;
    const done = target === 0 || e.scores[winner] >= target;
    e.phase = done ? "over" : "roundover";
    sfx.win();
  };

  /** اللي عليه الدور يسحب (أو يسحب العقوبة المكدّسة) */
  const doDraw = (e: Engine, id: string, auto = false) => {
    if (e.pending > 0) {
      const n = e.pending;
      drawCards(e, id, n);
      e.pending = 0;
      say(e, id, `سحب ${ar(n)} ورقات 😬`);
      sfx.wrong();
      passTurn(e);
      return;
    }
    if (e.drew) return;
    const top = e.discard[e.discard.length - 1];
    let got: Card[] = [];
    let playable: Card | null = null;
    do {
      const one = drawCards(e, id, 1);
      if (!one.length) break;
      got = [...got, ...one];
      if (canPlay(one[0], top, e.color, 0, stacking)) playable = one[0];
    } while (drawUntil && !playable);
    say(e, id, got.length === 1 ? "سحب ورقة" : `سحب ${ar(got.length)} ورقات`);
    sfx.pop();
    if (playable && !auto) {
      e.drew = id;
      e.drawn = playable.id;
    } else passTurn(e);
  };

  const doPlay = (e: Engine, id: string, cardId: string, chosen: UnoColor | null | undefined, call: boolean) => {
    const hand = e.hands[id] ?? [];
    const card = hand.find((c) => c.id === cardId);
    if (!card) return;
    if (e.drew === id && e.drawn !== cardId) return;
    const top = e.discard[e.discard.length - 1];
    if (!canPlay(card, top, e.color, e.pending, stacking)) return;
    const wild = card.kind === "wild" || card.kind === "wild4";
    if (wild && (!chosen || !UNO_COLORS.includes(chosen))) return;
    e.hands[id] = hand.filter((c) => c.id !== cardId);
    e.discard.push(card);
    e.color = wild ? chosen! : card.color!;
    // اللي قبله ما قفطه أحد: انتهت فرصتهم
    if (e.exposed && e.exposed !== id) e.exposed = null;
    let text = `لعب ${cardLabel(card)}`;
    if (wild) text += ` واختار ${COLOR_NAMES[e.color]}`;
    sfx.pop();

    if (!e.hands[id].length) {
      say(e, id, `${text} وخلّص! 🎉`, card);
      endRound(e, id);
      return;
    }
    if (e.hands[id].length === 1 && callOn) {
      if (call) {
        e.called = [...e.called.filter((x) => x !== id), id];
        text += " · باقي وحدة! ☝️";
      } else e.exposed = id;
    }

    const two = e.order.length === 2;
    if (card.kind === "skip") {
      say(e, id, `${text} · ${nameOf(nextId(e, id))} انمنع 🚫`, card);
      passTurn(e, 2);
    } else if (card.kind === "rev") {
      e.dir = e.dir === 1 ? -1 : 1;
      say(e, id, `${text} · الدور انعكس 🔄`, card);
      passTurn(e, two ? 2 : 1);
    } else if (card.kind === "draw2" || card.kind === "wild4") {
      const n = card.kind === "draw2" ? 2 : 4;
      if (stacking) {
        e.pending += n;
        say(e, id, `${text} · على ${nameOf(nextId(e, id))} ${ar(e.pending)} ورقات`, card);
        passTurn(e);
      } else {
        const victim = nextId(e, id);
        drawCards(e, victim, n);
        say(e, id, `${text} · ${nameOf(victim)} يسحب ${ar(n)} ويتعدّاه الدور`, card);
        passTurn(e, 2);
      }
    } else {
      say(e, id, text, card);
      passTurn(e);
    }
  };

  useEffect(() => {
    onAction((a: PlayerAction) => {
      const e = eng.current;
      if (!e || !a.type.startsWith("uno-") || !players.some((p) => p.id === a.from)) return;
      if (!("rid" in a) || a.rid !== e.rid || e.phase !== "play") return;
      if (a.type === "uno-call") {
        if (!callOn || (e.hands[a.from]?.length ?? 0) !== 1) return;
        if (!e.called.includes(a.from)) e.called = [...e.called, a.from];
        if (e.exposed === a.from) {
          e.exposed = null;
          say(e, a.from, "قال «باقي وحدة!» ☝️ قبل لا يقفطونه");
        }
        push();
        return;
      }
      if (a.type === "uno-catch") {
        if (!callOn || e.exposed !== a.target || a.from === a.target) return;
        drawCards(e, a.target, 2);
        e.exposed = null;
        say(e, a.from, `قفط ${nameOf(a.target)}! نسي «باقي وحدة» ويسحب ورقتين 😂`);
        sfx.buzz();
        push();
        return;
      }
      if (e.turn !== a.from) return;
      if (e.exposed && e.exposed !== a.from) e.exposed = null;
      if (a.type === "uno-play") doPlay(e, a.from, a.card, a.color, !!a.call);
      else if (a.type === "uno-draw") doDraw(e, a.from);
      else if (a.type === "uno-keep" && e.drew === a.from) {
        say(e, a.from, "سحب وخلّى الورقة");
        passTurn(e);
      } else return;
      push();
    });
    return () => onAction(null);
    // الدوال اللي فوق تقرا من eng.current بس
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onAction, players, push, callOn]);

  // وقت الدور: لو خلص يسحب ويروح الدور
  useEffect(() => {
    if (!secs) return;
    const t = setInterval(() => {
      const e = eng.current;
      if (!e || e.phase !== "play" || e.endsAt === null) {
        setSecsLeft(null);
        return;
      }
      const left = Math.max(0, Math.ceil((e.endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      const who = e.turn;
      if (e.drew === who) {
        say(e, who, "خلص وقته وخلّى الورقة ⏱️");
        passTurn(e);
      } else {
        doDraw(e, who, true);
        if (e.last) e.last = { ...e.last, text: `خلص وقته ⏱️ ${e.last.text}` };
      }
      push();
    }, 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secs, push]);

  // الوقت يمشي بالحالة المنشورة
  useEffect(() => {
    if (view) publish({ ...view, secsLeft });
  }, [view, secsLeft, publish]);

  const skipTurn = () => {
    const e = eng.current;
    if (!e || e.phase !== "play") return;
    const who = e.turn;
    doDraw(e, who, true);
    if (e.turn === who) passTurn(e);
    if (e.last) e.last = { ...e.last, text: `تعدّاه الدور من الشاشة · ${e.last.text}` };
    push();
  };

  const finishGame = () => {
    const e = eng.current;
    const sc = e?.scores ?? {};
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
          تخطّى الدور
        </button>
      )}
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        إنهاء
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
              <span className="flex items-center gap-1 text-lg" aria-label={`${ar(n)} ورقات`}>
                <span className="inline-flex">
                  {Array.from({ length: Math.min(n, 8) }, (_, i) => (
                    <UnoBack key={i} w={16} className={i ? "-ms-2.5" : ""} />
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
              عليه يسحب {ar(s.pending)} ورقات… إلا لو رد بـ+٢ أو +٤ 😈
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
