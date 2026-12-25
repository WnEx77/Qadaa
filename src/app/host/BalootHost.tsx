"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { confirmEnd } from "@/components/Dialogs";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import BalootCard, { BalootBack } from "@/components/BalootCard";
import { gameNow } from "@/lib/clock";
import { type GameOptions, opt } from "@/lib/options";
import { type BalootState, type PlayerAction, type TeamId, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import {
  type BidMove,
  BalootHand,
  type DoubleMove,
  MULT_NAME,
  SUIT_NAME,
  SUIT_SYM,
  botBid,
  botDouble,
  botPlay,
  sideOf,
  sortHand,
} from "@/lib/baloot";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const TITLE = "♠️ بلوت";
type Seat = BalootState["seats"][number];

const BOTS: Seat[] = [
  { id: "bot-1", name: "دلّول", emoji: "🫖", bot: true },
  { id: "bot-2", name: "دلّولة", emoji: "☕", bot: true },
  { id: "bot-3", name: "أبو دلّول", emoji: "🧔", bot: true },
];

/** مكان كل مقعد على الطاولة: ٠ تحت، ١ يمين، ٢ فوق، ٣ يسار (الدور عكس عقارب الساعة) */
const POS = ["bottom", "right", "top", "left"] as const;

type Engine = {
  hand: BalootHand | null;
  handNo: number;
  dealer: number;
  scores: Record<TeamId, number>;
  phase: BalootState["phase"];
  winner: TeamId | null;
};

const contractText = (k: BalootState["contract"], mult = 1) =>
  !k ? "" : `${k.type === "sun" ? "صن ☀️" : `حكم ${SUIT_SYM[k.trump!]} ${SUIT_NAME[k.trump!]}`}${mult > 1 ? ` · ${MULT_NAME[mult]}` : ""}`;

export default function BalootHost({ ctx, code, options }: { ctx: HostContext; code: string; options?: GameOptions }) {
  const { onAction, publish, finish, sendPrivate } = ctx;
  const [setup] = useState(() => ({
    gameId: `${code}-${Date.now().toString(36)}`,
    target: opt("baloot", options, "target"),
    secs: opt("baloot", options, "seconds"),
  }));
  const { gameId, target, secs } = setup;
  const [seats, setSeats] = useState<Seat[]>(() => {
    const humans = ctx.players.slice(0, 4).map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, bot: false }));
    // اللاعبين بالتناوب على الفريقين، والناقص يكمله دلّول
    const out: Seat[] = [];
    let b = 0;
    for (let i = 0; i < 4; i++) out.push(humans[i] ?? BOTS[b++]);
    return out;
  });
  const [pick, setPick] = useState<number | null>(null);
  const seatsRef = useRef(seats);
  const playersRef = useRef(ctx.players);
  useEffect(() => {
    seatsRef.current = seats;
    playersRef.current = ctx.players;
  });
  const eng = useRef<Engine>({ hand: null, handNo: 0, dealer: 3, scores: { a: 0, b: 0 }, phase: "seat", winner: null });
  const [view, setView] = useState<BalootState | null>(null);
  const [secsLeft, setSecsLeft] = useState<number | null>(null);
  const endsAt = useRef<number | null>(null);
  const lastTurnKey = useRef("");

  const teamNames = useCallback(
    (ss: Seat[]): Record<TeamId, string> => ({
      a: `${ss[0].name} و${ss[2].name}`,
      b: `${ss[1].name} و${ss[3].name}`,
    }),
    [],
  );

  /** المقعد يلعبه البوت لو هو دلّول، أو اللاعب طلع من الغرفة */
  const isBot = useCallback((seat: number) => {
    const s = seatsRef.current[seat];
    return s.bot || !playersRef.current.some((p) => p.id === s.id);
  }, []);

  const push = useCallback(() => {
    const e = eng.current;
    const h = e.hand;
    const ss = seatsRef.current;
    const hid = `${gameId}-h${e.handNo}`;
    const done = e.phase === "hand" || e.phase === "over";
    const turn = h && (h.phase === "bid" || h.phase === "double" || (h.phase === "play" && !h.full)) ? h.turn : null;
    // وقت الدور يبدأ من جديد كل ما تغيّر اللي عليه الدور أو المرحلة
    const key = `${hid}-${h?.phase}-${turn}-${h?.trickNo}-${h?.trick.length}`;
    if (key !== lastTurnKey.current) {
      lastTurnKey.current = key;
      endsAt.current = secs && turn !== null && !isBot(turn) ? gameNow() + secs * 1000 : null;
    }
    // مرحلة الشاشة تمشي مع مرحلة التوزيعة
    const phase: BalootState["phase"] =
      e.phase === "seat" || done || !h ? e.phase : h.phase === "double" ? "double" : h.phase === "play" || h.phase === "done" ? "play" : "bid";
    setView({
      kind: "baloot",
      phase,
      hid,
      handNo: e.handNo,
      seats: ss,
      teamNames: teamNames(ss),
      dealer: e.dealer,
      turn,
      flip: h && !h.contract ? h.flip : null,
      bidRound: h?.bidRound ?? 1,
      bids: h?.bids ?? [null, null, null, null],
      contract: h?.contract ?? null,
      mult: h?.mult ?? 1,
      coffee: h?.coffee ?? false,
      counts: h ? h.hands.map((x) => x.length) : [0, 0, 0, 0],
      trick: h?.trick ?? [],
      lastTrick: h?.lastTrick ?? null,
      tricks: h?.tricks ?? { a: 0, b: 0 },
      projects: h?.projShown ? h.shown : null,
      projWinner: h?.projShown ? h.projWinner : null,
      balootSeat: h?.balootSaid ? h.balootSeat : null,
      declared: h?.declared ?? [false, false, false, false],
      scores: e.scores,
      target,
      secsLeft: null,
      result: done ? (h?.result ?? null) : null,
      hands: null,
      winner: e.winner,
      log: h?.log ?? "",
      seq: h?.seq ?? 0,
    });
    if (!h) return;
    ss.forEach((s, seat) => {
      if (s.bot) return;
      const ask =
        h.phase === "bid" && h.turn === seat
          ? { type: "bid" as const, options: h.bidOptions(seat) }
          : h.phase === "double" && h.turn === seat
            ? { type: "double" as const, options: h.doubleOptions(seat) }
            : h.phase === "play" && h.turn === seat && !h.full
              ? { type: "play" as const, legal: h.legal(seat) }
              : null;
      const declare = [...new Set(h.declarable(seat).map((p) => p.name))];
      sendPrivate(s.id, { kind: "baloot-hand", hid, seat, hand: sortHand(h.hands[seat], h.contract), ask, declare, baloot: h.canSayBaloot(seat) });
    });
  }, [gameId, secs, target, teamNames, isBot, sendPrivate]);

  const deal = useCallback(() => {
    const e = eng.current;
    e.dealer = (e.dealer + 1) % 4;
    e.handNo++;
    const h = new BalootHand(e.dealer);
    h.scores = e.scores;
    e.hand = h;
    e.phase = "bid";
    sfx.whoosh();
    push();
  }, [push]);

  /** حركة من لاعب أو بوت */
  const move = useCallback(
    (seat: number, m: string) => {
      const e = eng.current;
      const h = e.hand;
      if (!h) return false;
      let ok = false;
      if (h.phase === "bid") ok = h.bid(seat, m as BidMove);
      else if (h.phase === "double") ok = h.double(seat, m as DoubleMove);
      else if (h.phase === "play" && m === "declare") ok = h.declare(seat);
      else if (h.phase === "play" && m === "baloot") ok = h.sayBaloot(seat);
      else if (h.phase === "play") {
        ok = h.play(seat, m);
        if (ok) sfx.pop();
      }
      if (!ok) return false;
      push();
      return true;
    },
    [push],
  );

  const autoMove = useCallback(
    (seat: number) => {
      const h = eng.current.hand;
      if (!h || h.turn !== seat) return;
      if (h.phase === "bid") move(seat, botBid(h, seat));
      else if (h.phase === "double") move(seat, botDouble(h, seat));
      else if (h.phase === "play" && !h.full) {
        // دلّول يعلن مشاريعه والبلوت قبل ما يلعب
        if (h.declarable(seat).length) h.declare(seat);
        if (h.canSayBaloot(seat)) h.sayBaloot(seat);
        move(seat, botPlay(h, seat));
      }
    },
    [move],
  );

  const endHand = useCallback(() => {
    const e = eng.current;
    const r = e.hand?.result;
    if (!r) return;
    e.scores = { a: e.scores.a + r.total.a, b: e.scores.b + r.total.b };
    if (r.coffee) e.winner = r.winner;
    else if ((e.scores.a >= target || e.scores.b >= target) && e.scores.a !== e.scores.b) e.winner = e.scores.a > e.scores.b ? "a" : "b";
    e.phase = e.winner ? "over" : "hand";
    sfx.win();
    push();
  }, [target, push]);

  // حركات الجوالات
  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type !== "baloot") return;
      const e = eng.current;
      if (!e.hand || a.hid !== `${gameId}-h${e.handNo}`) return;
      const seat = seatsRef.current.findIndex((s) => s.id === a.from && !s.bot);
      if (seat < 0) return;
      move(seat, a.move);
    });
    return () => onAction(null);
  }, [onAction, gameId, move]);

  // دلّول يلعب، واللمّة المكتملة تنشال، وإعادة التوزيع، ونهاية التوزيعة
  useEffect(() => {
    const h = eng.current.hand;
    if (!view || !h || (view.phase !== "bid" && view.phase !== "double" && view.phase !== "play")) return;
    let t: ReturnType<typeof setTimeout> | null = null;
    if (h.phase === "redeal") t = setTimeout(deal, 1800);
    else if (h.phase === "done") t = setTimeout(endHand, 900);
    else if (h.full)
      t = setTimeout(() => {
        h.collect();
        push();
      }, 1400);
    else if (isBot(h.turn))
      // دلّول يلعب بسرعة، واللاعب اللي انقطع ننتظره شوي قبل ما يلعب دلّول بداله
      t = setTimeout(() => autoMove(h.turn), seatsRef.current[h.turn].bot ? (h.phase === "play" ? 900 : 1100) : 6000);
    return () => {
      if (t) clearTimeout(t);
    };
  }, [view, ctx.players, deal, endHand, push, autoMove, isBot]);

  // وقت الدور: لو خلص يلعب دلّول بداله
  useEffect(() => {
    if (!secs) return;
    const iv = setInterval(() => {
      const h = eng.current.hand;
      if (endsAt.current === null || !h) {
        setSecsLeft(null);
        return;
      }
      const left = Math.max(0, Math.ceil((endsAt.current - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      endsAt.current = null;
      autoMove(h.turn);
    }, 250);
    return () => clearInterval(iv);
  }, [secs, autoMove]);

  useEffect(() => {
    if (view) publish({ ...view, secsLeft });
  }, [view, secsLeft, publish]);

  // أول شي: شاشة الجلسة
  useEffect(() => {
    if (!view) push();
  }, [view, push]);

  const swap = (i: number) => {
    if (pick === null) return setPick(i);
    if (pick !== i) {
      const ss = [...seats];
      [ss[pick], ss[i]] = [ss[i], ss[pick]];
      seatsRef.current = ss;
      setSeats(ss);
    }
    setPick(null);
    setTimeout(push, 0);
  };
  const shuffleSeats = () => {
    const ss = [...seats].sort(() => Math.random() - 0.5);
    seatsRef.current = ss;
    setSeats(ss);
    setPick(null);
    setTimeout(push, 0);
  };

  const finishGame = () => {
    const e = eng.current;
    const sc = e.scores;
    const ss = seatsRef.current;
    const names = teamNames(ss);
    const win: TeamId | null = e.winner ?? (sc.a === sc.b ? null : sc.a > sc.b ? "a" : "b");
    finish({
      kind: "baloot",
      headline: win ? `🏆 ${names[win]} كسبوا البلوت` : "تعادل 🤝",
      teamScores: { a: sc.a, b: sc.b },
      players: ss
        .map((s, i) => ({ id: s.bot ? undefined : s.id, name: s.name, emoji: s.emoji, team: sideOf(i), score: sc[sideOf(i)] }))
        .filter((p) => p.id),
      winnerTeam: win ?? undefined,
      noWinner: !win,
    });
  };

  const right = (
    <span className="flex items-center gap-2">
      {view && view.phase !== "seat" && (
        <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
          توزيعة {ar(view.handNo)} · على {ar(target)}
        </span>
      )}
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        إنهاء
      </button>
    </span>
  );

  if (!view) return <HostShell title={TITLE} code={code} right={right} wide>{null}</HostShell>;
  const s = view;
  const names = s.teamNames;
  const seatName = (i: number) => `${s.seats[i].emoji} ${s.seats[i].name}`;

  /* ─────────── الجلسة ─────────── */
  if (s.phase === "seat") {
    const box = (i: number) => (
      <button
        key={i}
        type="button"
        onClick={() => swap(i)}
        className={`flex min-w-[200px] flex-col items-center gap-1 rounded-[22px] px-5 py-3 text-2xl font-bold transition ${sideOf(i) === "a" ? "bg-saffron" : "bg-mint"} ${pick === i ? "scale-105 ring-4 ring-shemagh" : "hover:scale-105"}`}
      >
        <span className="text-4xl">{s.seats[i].emoji}</span>
        {s.seats[i].name}
        <span className="text-[15px] font-medium opacity-70">{s.seats[i].bot ? "🤖 يلعب لحاله" : sideOf(i) === "a" ? "الفريق الأول" : "الفريق الثاني"}</span>
      </button>
    );
    return (
      <HostShell title={TITLE} code={code} right={right} wide>
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <h1 className="font-display text-5xl">مين يقابل مين؟</h1>
          <p className="max-w-[640px] text-xl">اللي قدامك خويك. اضغط مقعدين عشان تبدّلهم{ctx.players.length < 4 ? "، ودلّول يكمّل الناقص" : ""}.</p>
          <div dir="ltr" className="grid grid-cols-3 grid-rows-3 items-center justify-items-center gap-4 [&>*]:[direction:rtl]">
            <div className="col-start-2 row-start-1">{box(2)}</div>
            <div className="col-start-1 row-start-2">{box(3)}</div>
            <div className="col-start-2 row-start-2 grid h-[150px] w-[220px] place-items-center rounded-[40px] border-[6px] border-[#2f6b3a] bg-[#3f8f4e] font-display text-4xl text-paper">
              ♠ ♥ ♣ ♦
            </div>
            <div className="col-start-3 row-start-2">{box(1)}</div>
            <div className="col-start-2 row-start-3">{box(0)}</div>
          </div>
          {ctx.players.length > 4 && <p className="text-lg opacity-70">البلوت لأربعة بس: الباقين يتفرجون 👀</p>}
          <div className="flex gap-3">
            <button type="button" onClick={shuffleSeats} className="rounded-[18px] bg-white px-6 py-3 text-2xl font-bold">
              🎲 عشوائي
            </button>
            <button
              type="button"
              onClick={deal}
              className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              وزّع الورق ←
            </button>
          </div>
        </div>
      </HostShell>
    );
  }

  /* ─────────── الطاولة ─────────── */
  const seatBox = (i: number) => {
    const active = s.turn === i;
    const n = s.counts[i];
    const pos = POS[i];
    const vertical = pos === "left" || pos === "right";
    return (
      <div
        className={`flex flex-col items-center gap-1.5 rounded-[20px] px-4 py-2 transition ${active ? "scale-105 ring-4 ring-coffee" : ""} ${sideOf(i) === "a" ? "bg-saffron" : "bg-mint"}`}
      >
        <span className="text-xl font-bold">
          {seatName(i)}
          {s.dealer === i && <span title="الموزّع"> 🃏</span>}
        </span>
        <span className={`flex ${vertical ? "" : ""}`}>
          {Array.from({ length: Math.min(n, 8) }, (_, k) => (
            <BalootBack key={k} w={20} className={k ? "-ms-3" : ""} />
          ))}
        </span>
        {s.bids[i] && (s.phase === "bid" || s.phase === "double") && (
          <span key={s.bids[i]} className="pop-in rounded-full bg-white px-3 py-0.5 text-lg font-bold">
            {s.bids[i]}
          </span>
        )}
        {s.contract?.buyer === i && s.phase !== "bid" && <span className="rounded-full bg-coffee px-3 text-[15px] text-paper">المشتري</span>}
        {s.phase === "play" && !s.projects && s.declared[i] && <span className="pop-in rounded-full bg-white px-3 text-[15px] font-bold">✋ عندي مشروع</span>}
        {s.balootSeat === i && s.phase === "play" && <span className="pop-in rounded-full bg-white px-3 text-[15px] font-bold">👑 بلوت</span>}
        {active && secsLeft !== null && <span className={`font-display text-2xl ${secsLeft <= 5 ? "text-shemagh" : ""}`}>⏱️ {ar(secsLeft)}</span>}
      </div>
    );
  };

  const offset: Record<(typeof POS)[number], string> = {
    bottom: "translate-y-[78px]",
    top: "-translate-y-[78px]",
    right: "translate-x-[120px]",
    left: "-translate-x-[120px]",
  };
  const shown = s.trick.length ? s.trick : [];

  const center = (
    <div className="relative grid h-[340px] w-[min(560px,90%)] place-items-center rounded-[60px] border-[8px] border-[#2f6b3a] bg-[#3f8f4e] shadow-inner">
      {s.phase === "bid" && s.flip && (
        <div className="flex flex-col items-center gap-2 text-paper">
          <BalootCard card={s.flip} w={96} className="pop-in" />
          <span className="text-xl font-bold">{s.bidRound === 1 ? "الدورة الأولى" : "الدورة الثانية: اختار أي نوع"}</span>
        </div>
      )}
      {s.phase === "double" && (
        <div className="flex flex-col items-center gap-2 text-center text-paper">
          <span className="font-display text-4xl">{contractText(s.contract, s.mult)}</span>
          <span className="text-2xl">
            {s.turn !== null ? `${seatName(s.turn)} يفكر… ` : ""}
            {s.mult === 1 ? "يدبّل؟ 🤔" : "يرد؟ 😏"}
          </span>
        </div>
      )}
      {s.phase === "play" &&
        shown.map((p) => (
          <div key={p.card} className={`absolute ${offset[POS[p.seat]]}`}>
            <BalootCard card={p.card} w={82} className="pop-in" />
          </div>
        ))}
      {s.phase === "play" && !shown.length && s.lastTrick && (
        <span className="text-xl font-bold text-paper/80">آخر لمّة أخذها {seatName(s.lastTrick.winner)}</span>
      )}
    </div>
  );

  const scoreBoard = (
    <div className="flex flex-col gap-2">
      {(["a", "b"] as TeamId[]).map((t) => (
        <div key={t} className={`flex min-w-[240px] items-center justify-between gap-3 rounded-[20px] px-4 py-2 ${t === "a" ? "bg-saffron" : "bg-mint"}`}>
          <span className="text-lg font-bold">{names[t]}</span>
          <span className="font-display text-4xl">{ar(s.scores[t])}</span>
        </div>
      ))}
      {s.contract && (s.phase === "play" || s.phase === "double") && (
        <div className="rounded-[20px] bg-white px-4 py-2 text-center">
          <div className="font-display text-3xl">{contractText(s.contract, s.mult)}</div>
          <div className="text-[15px] opacity-70">اشتراها {seatName(s.contract.buyer)}</div>
          {s.coffee && <div className="font-bold text-shemagh">☕ قهوة! اللي يكسبها يكسب اللعبة</div>}
        </div>
      )}
      {s.phase === "play" && (
        <div className="rounded-[20px] bg-white px-4 py-2 text-center text-lg">
          الأكلات: {ar(s.tricks.a)} · {ar(s.tricks.b)}
        </div>
      )}
      {s.projects && (s.projects.length > 0 || s.balootSeat !== null) && s.phase === "play" && (
        <div className="pop-in rounded-[20px] bg-white px-4 py-2 text-center text-[16px]">
          <div className="font-bold">المشاريع</div>
          {s.projects.map((p, k) => (
            <div key={k} className={sideOf(p.seat) === s.projWinner ? "" : "line-through opacity-50"}>
              {seatName(p.seat)}: {p.name}
            </div>
          ))}
          {s.balootSeat !== null && <div>{seatName(s.balootSeat)}: بلوت 👑</div>}
        </div>
      )}
    </div>
  );

  /* ─────────── نتيجة التوزيعة ─────────── */
  if ((s.phase === "hand" || s.phase === "over") && s.result) {
    const r = s.result;
    const row = (label: string, a: number, b: number) => (
      <div className="grid grid-cols-[1fr_120px_120px] items-center gap-2 border-b border-coffee/10 py-1.5 text-2xl">
        <span>{label}</span>
        <span className="text-center font-bold">{ar(a)}</span>
        <span className="text-center font-bold">{ar(b)}</span>
      </div>
    );
    const head = r.coffee
      ? `☕ القهوة لـ${names[r.winner]}!`
      : r.kaboot
        ? `كبوت! 🔥 ${names[r.kaboot]} أخذوا كل الأكلات`
        : r.buyerLost
          ? `المشتري خسرانة 😬 النقاط كلها لـ${names[r.winner]}`
          : `${names[r.buyer]} جابوها ✅`;
    return (
      <HostShell title={TITLE} code={code} right={right} wide>
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood={s.phase === "over" ? "wow" : "happy"} className="h-[130px] w-[110px]" />
          <h1 className="text-center font-display text-5xl">{s.phase === "over" ? `🏆 ${names[s.winner!]} كسبوا!` : head}</h1>
          {s.phase === "over" && <p className="text-2xl">{head}</p>}
          <p className="text-xl opacity-70">
            {contractText(s.contract, r.mult)} · اشتراها {s.contract ? seatName(s.contract.buyer) : ""}
          </p>
          <div className="w-full max-w-[640px] rounded-[24px] bg-white px-6 py-3">
            <div className="grid grid-cols-[1fr_120px_120px] gap-2 pb-1 text-center text-lg font-bold">
              <span />
              <span className="rounded-full bg-saffron py-1">{names.a}</span>
              <span className="rounded-full bg-mint py-1">{names.b}</span>
            </div>
            {row("الأبناط", r.raw.a, r.raw.b)}
            {row("النقاط", r.pts.a, r.pts.b)}
            {(r.proj.a > 0 || r.proj.b > 0) && row("المشاريع", r.proj.a, r.proj.b)}
            {(r.baloot.a > 0 || r.baloot.b > 0) && row("بلوت 👑", r.baloot.a, r.baloot.b)}
            {row(r.mult > 1 ? `المجموع (×${ar(r.mult)})` : "المجموع", r.total.a, r.total.b)}
            <div className="grid grid-cols-[1fr_120px_120px] items-center gap-2 pt-2 font-display text-4xl">
              <span className="text-2xl">الصكّة</span>
              <span className="text-center">{ar(s.scores.a)}</span>
              <span className="text-center">{ar(s.scores.b)}</span>
            </div>
          </div>
          {s.phase === "hand" ? (
            <button
              type="button"
              onClick={deal}
              className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
            >
              التوزيعة الجاية ←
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
      </HostShell>
    );
  }

  return (
    <HostShell title={TITLE} code={code} right={right} wide>
      <RoundSplash key={s.hid} text={`توزيعة ${ar(s.handNo)}`} />
      <div className="flex flex-1 flex-wrap items-center justify-center gap-6">
        <div dir="ltr" className="grid flex-[1_1_640px] grid-cols-[auto_1fr_auto] grid-rows-[auto_1fr_auto] items-center justify-items-center gap-3 [&>*]:[direction:rtl]">
          <div className="col-start-2 row-start-1">{seatBox(2)}</div>
          <div className="col-start-1 row-start-2">{seatBox(3)}</div>
          <div className="col-start-2 row-start-2 flex w-full justify-center">{center}</div>
          <div className="col-start-3 row-start-2">{seatBox(1)}</div>
          <div className="col-start-2 row-start-3">{seatBox(0)}</div>
        </div>
        <aside className="flex flex-col items-center gap-3">
          {scoreBoard}
          {s.log && s.phase !== "play" && (
            <p key={s.seq} className="pop-in max-w-[260px] text-center text-xl">
              {s.log}
            </p>
          )}
        </aside>
      </div>
    </HostShell>
  );
}

