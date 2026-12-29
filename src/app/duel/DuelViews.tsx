"use client";

import { countAr, SECS } from "@/lib/room";
import { useEffect, useState } from "react";
import Dallool from "@/components/Dallool";
import { DUEL_ONLINE } from "@/lib/duel";
import { useAccount } from "@/components/SignInGate";
import QuestionImage from "@/components/QuestionImage";
import SaudiMap, { Pin, Star, fullView } from "@/components/SaudiMap";
import Scene from "@/components/Scenes";
import { type Hsb, css } from "@/lib/colors";
import {
  type BotLevel,
  COLOR_SHOW_MS,
  DUEL_GAMES,
  type DuelPlayer,
  type DuelState,
  REACTIONS,
  ROUND_MS,
  TOP10_STRIKES,
  gameTitle,
} from "@/lib/duel";
import { kmText, mapOf, toXY } from "@/lib/geo";
import { bigText, offText } from "@/lib/guess";
import { ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import { slotPoints } from "@/lib/top10";
import { PinMap } from "../join/GeoViews";
import { GuessInput } from "../join/GuessViews";
import { SendBox } from "../join/NewViews";
import { ColorPicker } from "../join/PartyViews";
import type { MatchApi } from "./DuelApp";
import UnoCard from "@/components/UnoCard";
import type { PlayerAction, UnoState } from "@/lib/room";
import { UnoPlayer } from "../join/UnoViews";

const ME_COLOR = "#d62839";
const OPP_COLOR = "#2b6cb0";

function useTick(ms = 250) {
  const [, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

const fmt1 = (n: number) => ar(Math.round(n * 10) / 10);

export default function DuelMatch({
  api,
  onNewOpponent,
  onBot,
  onHome,
}: {
  api: MatchApi;
  onNewOpponent: () => void;
  onBot: (l: BotLevel) => void;
  onHome: () => void;
}) {
  useTick();
  const { state: s, opp, clock } = api;
  const now = clock();
  const secs = s?.endsAt ? Math.max(0, Math.ceil((s.endsAt - now) / 1000)) : null;

  if (!s)
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Dallool mood="wow" className="h-[200px] w-[170px]" />
        <p className="font-display text-4xl">لقينا لك خصم! ⚔️</p>
        <p className="text-2xl">
          {opp.emoji} {opp.name}
        </p>
        <p className="opacity-70">نجهّز المباراة…</p>
      </div>
    );

  return (
    <div className="flex flex-1 flex-col gap-3">
      <Scoreboard api={api} secs={secs} />
      {api.opponentLeft && s.phase !== "over" ? (
        <Left opp={opp} onNewOpponent={onNewOpponent} onBot={onBot} onHome={onHome} />
      ) : (
        <>
          {s.phase === "vote" && <Vote api={api} secs={secs} />}
          {s.phase === "intro" && <Intro s={s} />}
          {(s.phase === "play" || s.phase === "reveal") && s.pub && <Round api={api} secs={secs ?? 0} now={now} />}
          {s.phase === "over" && <Over api={api} onNewOpponent={onNewOpponent} onHome={onHome} />}
        </>
      )}
      <ReactionBar api={api} />
    </div>
  );
}

function Chip({ p, score, side, bubble, color }: { p: DuelPlayer; score: number; side: "me" | "opp"; bubble?: string; color: string }) {
  return (
    <div className={`relative flex min-w-0 flex-1 items-center gap-2 rounded-[18px] bg-white px-3 py-2 ${side === "opp" ? "flex-row-reverse text-left" : ""}`} style={{ boxShadow: `inset 0 -4px 0 ${color}` }}>
      <span className="text-3xl">{p.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{side === "me" ? "أنت" : p.name}</span>
        <b className="font-display text-2xl">{fmt1(score)}</b>
      </span>
      {bubble && (
        <span key={bubble} className="pop-in absolute -top-7 start-2 rounded-full bg-white px-2 text-3xl shadow">
          {bubble}
        </span>
      )}
    </div>
  );
}

function Scoreboard({ api, secs }: { api: MatchApi; secs: number | null }) {
  const { state: s, me, opp, reactions } = api;
  if (!s) return null;
  const last = (id: string) => reactions.filter((r) => r.from === id).at(-1)?.e;
  return (
    <div className="flex items-center gap-2 pt-6">
      <Chip p={me} score={s.scores[me.id] ?? 0} side="me" bubble={last(me.id)} color={ME_COLOR} />
      <span className="flex w-16 shrink-0 flex-col items-center">
        <span className="font-display text-xl">ضد</span>
        {secs !== null && s.phase !== "over" && !api.opp.bot && (
          <span className={`whitespace-nowrap font-display text-2xl ${secs <= 5 ? "text-shemagh" : ""}`}>⏱️{ar(secs)}</span>
        )}
      </span>
      <Chip p={opp} score={s.scores[opp.id] ?? 0} side="opp" bubble={last(opp.id)} color={OPP_COLOR} />
    </div>
  );
}

function ReactionBar({ api }: { api: MatchApi }) {
  return (
    <div className="mt-auto flex justify-center gap-2 pt-2">
      {REACTIONS.map((e) => (
        <button key={e} type="button" aria-label={`ردة فعل ${e}`} onClick={() => api.react(e)} className="h-11 w-11 rounded-full bg-white text-2xl shadow-sm active:scale-90">
          {e}
        </button>
      ))}
    </div>
  );
}

function Vote({ api, secs }: { api: MatchApi; secs: number | null }) {
  const { state: s, me, opp } = api;
  const { admin } = useAccount();
  if (!s) return null;
  const mine = s.votes[me.id];
  return (
    <div className="anim-in flex flex-col gap-3">
      <h1 className="text-center font-display text-4xl">وش نلعب؟ 🗳️</h1>
      <p className="text-center opacity-80">
        {secs !== null ? `باقي ${countAr(secs, SECS)}. ` : ""}لو اخترتوا لعبتين، دلّول يختار وحدة منهم.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {DUEL_GAMES.filter((g) => admin || !g.adminOnly).map((g) => (
          <button
            key={g.kind}
            type="button"
            onClick={() => {
              sfx.pop();
              api.act({ type: "vote", game: g.kind });
            }}
            className={`flex flex-col gap-1 overflow-hidden rounded-[20px] p-1.5 pb-2 text-center transition ${mine === g.kind ? "bg-saffron ring-4 ring-coffee" : "bg-white"}`}
          >
            <Scene id={g.scene} className="w-full rounded-[14px]" />
            <span className="font-display text-xl">{g.title}</span>
            <span className="text-[13px] leading-snug opacity-70">{g.desc}</span>
          </button>
        ))}
      </div>
      <p className="text-center text-lg">{s.votes[opp.id] ? `✅ ${opp.name} اختار` : `⏳ ${opp.name} يختار…`}</p>
    </div>
  );
}

function Intro({ s }: { s: DuelState }) {
  const g = DUEL_GAMES.find((x) => x.kind === s.game);
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
      {g && <Scene id={g.scene} className="w-full max-w-[360px] rounded-[24px]" />}
      <h1 className="font-display text-5xl">{gameTitle(s.game)}</h1>
      <p className="text-xl">{s.pickNote}</p>
      <p className="opacity-70">
        {ar(s.rounds)} {s.game === "top10" ? "قوائم" : "جولات"} – استعدوا…
      </p>
    </div>
  );
}

function Left({ opp, onNewOpponent, onBot, onHome }: { opp: DuelPlayer; onNewOpponent: () => void; onBot: (l: BotLevel) => void; onHome: () => void }) {
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Dallool mood="happy" className="h-[180px] w-[150px]" />
      <p className="font-display text-4xl">{opp.name} طلع 🏃 فزت! 🏆</p>
      <button type="button" onClick={() => onBot(2)} className="h-14 w-full rounded-[20px] bg-cardamom font-display text-2xl text-white">
        🤖 كمّل ضد دلّول
      </button>
      <button type="button" onClick={onNewOpponent} className="h-14 w-full rounded-[20px] bg-shemagh font-display text-2xl text-white">
        {DUEL_ONLINE ? "🎲 خصم جديد" : "🎚️ غيّر مستوى دلّول"}
      </button>
      <button type="button" onClick={onHome} className="opacity-70">
        رجوع
      </button>
    </div>
  );
}

function Over({ api, onNewOpponent, onHome }: { api: MatchApi; onNewOpponent: () => void; onHome: () => void }) {
  const { state: s, me, opp } = api;
  if (!s) return null;
  const a = s.scores[me.id] ?? 0;
  const b = s.scores[opp.id] ?? 0;
  const iAsked = s.rematch.includes(me.id);
  const theyAsked = s.rematch.includes(opp.id);
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <Dallool mood={a >= b ? "happy" : "sad"} className="h-[180px] w-[150px]" />
      <h1 className="font-display text-5xl">{a > b ? "فزت! 🏆" : a < b ? `فاز ${opp.name} 😅` : "تعادل 🤝"}</h1>
      <p className="text-2xl">
        {fmt1(a)} – {fmt1(b)}
      </p>
      {api.opponentLeft ? (
        <p className="opacity-70">{opp.name} طلع من المباراة</p>
      ) : (
        <button
          type="button"
          disabled={iAsked}
          onClick={() => api.act({ type: "rematch" })}
          className="h-14 w-full rounded-[20px] bg-cardamom font-display text-2xl text-white shadow-[0_5px_0_#2c7a37] disabled:opacity-60"
        >
          {iAsked ? "⏳ ننتظر خصمك يوافق…" : theyAsked ? `🔁 ${opp.name} يبي مباراة ثانية!` : "🔁 مباراة ثانية"}
        </button>
      )}
      <button type="button" onClick={onNewOpponent} className="h-14 w-full rounded-[20px] bg-shemagh font-display text-2xl text-white">
        {DUEL_ONLINE ? "🎲 خصم جديد" : "🎚️ غيّر مستوى دلّول"}
      </button>
      <button type="button" onClick={onHome} className="opacity-70">
        رجوع
      </button>
    </div>
  );
}

// ───────────────────────────── الجولات ─────────────────────────────

function RoundHead({ s }: { s: DuelState }) {
  return (
    <p className="text-center text-[15px] opacity-80">
      {gameTitle(s.game)} – {s.game === "top10" ? "قائمة" : "جولة"} {ar(s.round + 1)} من {ar(s.rounds)}
    </p>
  );
}

function Waiting({ api }: { api: MatchApi }) {
  const { state: s, opp } = api;
  const theyDone = s?.done.includes(opp.id);
  return <p className="text-center text-lg">✅ ثبّت جوابك. {theyDone ? "" : `ننتظر ${opp.name}…`}</p>;
}

function PtsLine({ api }: { api: MatchApi }) {
  const { state: s, me, opp } = api;
  if (!s?.pts) return null;
  return (
    <div className="flex justify-center gap-3 text-lg">
      <span className="rounded-full bg-white px-3 py-1" style={{ boxShadow: `inset 0 -3px 0 ${ME_COLOR}` }}>
        أنت +{fmt1(s.pts[me.id] ?? 0)}
      </span>
      <span className="rounded-full bg-white px-3 py-1" style={{ boxShadow: `inset 0 -3px 0 ${OPP_COLOR}` }}>
        {opp.name} +{fmt1(s.pts[opp.id] ?? 0)}
      </span>
    </div>
  );
}

function Round({ api, secs, now }: { api: MatchApi; secs: number; now: number }) {
  const s = api.state!;
  const pub = s.pub!;
  const reveal = s.phase === "reveal";
  const iDone = s.done.includes(api.me.id);
  const key = `${s.round}`;

  return (
    <div key={key} className="anim-in flex flex-1 flex-col gap-3">
      <RoundHead s={s} />
      {pub.kind === "fastest" && <Fastest api={api} reveal={reveal} iDone={iDone} />}
      {pub.kind === "guess" && (
        <>
          <h2 className="text-center font-display text-3xl leading-snug">{pub.question}</h2>
          {pub.note && <p className="text-center opacity-70">{pub.note}</p>}
          {!reveal &&
            (iDone ? (
              <Waiting api={api} />
            ) : (
              <GuessInput key={key} unit={pub.unit} secsLeft={secs} onSend={(v) => api.act({ type: "answer", round: s.round, value: v })} />
            ))}
          {reveal && pub.answer !== undefined && (
            <div className="flex flex-col gap-2 text-center">
              <p className="font-display text-4xl text-cardamom">
                {bigText(pub.answer)} {pub.unit}
              </p>
              {[api.me, api.opp].map((p) => {
                const g = pub.guesses?.[p.id];
                return (
                  <p key={p.id} className="text-lg">
                    {p.id === api.me.id ? "أنت" : p.name}: {g == null ? "ما جاوب 😴" : `${bigText(g)} (${offText(g, pub.answer!)})`}
                  </p>
                );
              })}
              {pub.explanation && <p className="text-[15px] opacity-70">{pub.explanation}</p>}
              <PtsLine api={api} />
            </div>
          )}
        </>
      )}
      {pub.kind === "geo" && <Geo api={api} reveal={reveal} iDone={iDone} secs={secs} />}
      {pub.kind === "emoji" && <Emoji api={api} reveal={reveal} />}
      {pub.kind === "color" && <Color api={api} reveal={reveal} iDone={iDone} now={now} />}
      {pub.kind === "top10" && <Top10 api={api} reveal={reveal} />}
      {pub.kind === "uno" && <Uno api={api} reveal={reveal} secs={secs} />}
    </div>
  );
}

function Fastest({ api, reveal, iDone }: { api: MatchApi; reveal: boolean; iDone: boolean }) {
  const s = api.state!;
  const pub = s.pub!;
  const [pick, setPick] = useState<{ r: number; i: number } | null>(null);
  if (pub.kind !== "fastest") return null;
  const mine = pick?.r === s.round ? pick.i : (pub.picks?.[api.me.id]?.opt ?? null);
  const COLORS = ["bg-saffron", "bg-cardamom text-white", "bg-shemagh text-white", "bg-coffee text-paper"];
  return (
    <>
      <p className="text-center text-[15px]">{pub.category}</p>
      <h2 className="text-center font-display text-3xl leading-snug">{pub.question}</h2>
      <QuestionImage src={pub.image} className="mx-auto max-h-[180px] rounded-[18px]" />
      <div className="grid gap-2">
        {pub.options.map((o, i) => {
          const right = reveal && pub.correct === i;
          const who = reveal ? [api.me, api.opp].filter((p) => pub.picks?.[p.id]?.opt === i) : [];
          return (
            <button
              key={i}
              type="button"
              disabled={reveal || iDone}
              onClick={() => {
                setPick({ r: s.round, i });
                sfx.pop();
                api.act({ type: "answer", round: s.round, value: { opt: i } });
              }}
              className={`flex min-h-14 items-center justify-between gap-2 rounded-[18px] px-4 py-3 text-start text-xl font-bold transition ${
                reveal ? (right ? "bg-cardamom text-white ring-4 ring-coffee" : "bg-white opacity-60") : mine === i ? "bg-coffee text-paper ring-4 ring-saffron" : COLORS[i % 4]
              } ${!reveal && iDone && mine !== i ? "opacity-40" : ""}`}
            >
              <span>{o}</span>
              <span className="text-2xl">
                {right && "✅"}
                {who.map((p) => p.emoji).join("")}
              </span>
            </button>
          );
        })}
      </div>
      {!reveal && iDone && <Waiting api={api} />}
      {reveal && <PtsLine api={api} />}
    </>
  );
}

function Geo({ api, reveal, iDone, secs }: { api: MatchApi; reveal: boolean; iDone: boolean; secs: number }) {
  const s = api.state!;
  const pub = s.pub!;
  if (pub.kind !== "geo") return null;
  const M = mapOf(pub.map);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={pub.image} alt="وين هذا المكان؟" className="max-h-[200px] w-full rounded-[18px] object-cover" />
      {pub.credit && <p className="-mt-2 text-center text-[11px] opacity-60">📷 {pub.credit}</p>}
      {!reveal &&
        (iDone ? (
          <Waiting api={api} />
        ) : (
          <PinMap key={s.round} map={M} labels="zoom" secsLeft={secs} onPick={(p) => api.act({ type: "answer", round: s.round, value: p })} />
        ))}
      {reveal && pub.answer && (
        <>
          <div className="relative h-[260px] overflow-hidden rounded-[22px] border-4 border-white">
            <SaudiMap map={M} view={fullView(M)} pxWidth={340} labels={false} className="absolute inset-0 h-full w-full">
              {(k) => {
                const t = toXY(pub.answer!, M);
                return (
                  <>
                    {[api.me, api.opp].map((p) => {
                      const g = pub.guesses?.[p.id];
                      if (!g) return null;
                      const m = toXY(g, M);
                      const c = p.id === api.me.id ? ME_COLOR : OPP_COLOR;
                      return (
                        <g key={p.id}>
                          <line x1={m.x} y1={m.y} x2={t.x} y2={t.y} stroke={c} strokeWidth={3 * k} strokeDasharray={`${8 * k} ${6 * k}`} />
                          <Pin x={m.x} y={m.y} k={k * 1.1} color={c} />
                        </g>
                      );
                    })}
                    <Star x={t.x} y={t.y} k={k * 1.3} />
                  </>
                );
              }}
            </SaudiMap>
          </div>
          <p className="text-center font-display text-2xl">⭐ {pub.answer.place}</p>
          {[api.me, api.opp].map((p) => {
            const km = pub.km?.[p.id];
            return (
              <p key={p.id} className="text-center text-lg">
                {p.id === api.me.id ? "أنت" : p.name}: {km == null ? "ما حط دبوس 😴" : `بعد ${kmText(km)}`}
              </p>
            );
          })}
          <PtsLine api={api} />
        </>
      )}
    </>
  );
}

function Emoji({ api, reveal }: { api: MatchApi; reveal: boolean }) {
  const s = api.state!;
  const pub = s.pub!;
  const flash = api.flash;
  if (pub.kind !== "emoji") return null;
  const mineSolved = pub.solved[api.me.id] !== undefined;
  const theirs = pub.solved[api.opp.id] !== undefined;
  return (
    <>
      <p className="text-center text-[15px]">{pub.cat}</p>
      <p className="text-center text-6xl leading-tight">{pub.emoji}</p>
      <p dir="rtl" className="text-center font-display text-3xl tracking-widest">
        {pub.shape}
      </p>
      {pub.hint && !reveal && <p className="text-center">💡 أول حرف: «{pub.hint}»</p>}
      {!reveal &&
        (mineSolved ? (
          <p className="text-center font-display text-3xl text-cardamom">حليتها! 🎉</p>
        ) : (
          <SendBox placeholder="جوابك…" button="أرسل" max={40} onSend={(t) => api.act({ type: "answer", round: s.round, value: t })} />
        ))}
      {!reveal && !mineSolved && flash && <p className="pop-in text-center text-lg font-bold">{flash.text}</p>}
      {!reveal && theirs && <p className="text-center text-lg">🏁 {api.opp.name} حلّها!{!mineSolved && !api.opp.bot && " باقي لك ١٠ ثواني"}</p>}
      {!reveal && !mineSolved && api.opp.bot && <SkipButton onSkip={() => api.act({ type: "skip", round: s.round })} label="ما عرفتها ⏭️" />}
      {reveal && (
        <div className="flex flex-col gap-2 text-center">
          <p className="font-display text-4xl text-cardamom">{pub.answer}</p>
          {[api.me, api.opp].map((p) => (
            <p key={p.id} className="text-lg">
              {p.id === api.me.id ? "أنت" : p.name}:{" "}
              {pub.solved[p.id] === undefined ? "ما حلّها 😅" : pub.solved[p.id] === 0 ? "حلّها أول 🥇" : "حلّها ثاني 🥈"}
            </p>
          ))}
          <PtsLine api={api} />
        </div>
      )}
    </>
  );
}

function SkipButton({ onSkip, label }: { onSkip: () => void; label: string }) {
  return (
    <button type="button" onClick={onSkip} className="self-center rounded-full bg-sand px-5 py-2 font-bold">
      {label}
    </button>
  );
}

function Swatch({ c, label }: { c: Hsb | null | undefined; label: string }) {
  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <div className="h-20 w-full rounded-[16px] border-4 border-white" style={{ background: c ? css(c) : "repeating-linear-gradient(45deg,#eee,#eee 8px,#fff 8px,#fff 16px)" }} />
      <span className="text-[15px]">{label}</span>
    </div>
  );
}

function Color({ api, reveal, iDone, now }: { api: MatchApi; reveal: boolean; iDone: boolean; now: number }) {
  const s = api.state!;
  const pub = s.pub!;
  if (pub.kind !== "color") return null;
  const startedAt = s.roundAt ?? (s.endsAt ?? now) - ROUND_MS.color;
  const showing = !reveal && now < startedAt + COLOR_SHOW_MS;
  if (showing)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[28px] p-6 text-center" style={{ background: css(pub.target) }}>
        <span className="rounded-full bg-white/85 px-4 py-1 font-display text-3xl">احفظه! 👀</span>
        <span className="rounded-full bg-white/85 px-4 font-display text-5xl">{ar(Math.ceil((startedAt + COLOR_SHOW_MS - now) / 1000))}</span>
      </div>
    );
  if (!reveal)
    return iDone ? (
      <Waiting api={api} />
    ) : (
      <>
        <p className="text-center text-xl">طلّع نفس اللون اللي شفته 🎨</p>
        <ColorPicker key={s.round} onPick={(c) => api.act({ type: "answer", round: s.round, value: c })} />
      </>
    );
  return (
    <div className="flex flex-col gap-3 text-center">
      <div className="flex gap-2">
        <Swatch c={pub.target} label="اللون الصح" />
        <Swatch c={pub.guesses?.[api.me.id]} label="لونك" />
        <Swatch c={pub.guesses?.[api.opp.id]} label={api.opp.name} />
      </div>
      <PtsLine api={api} />
    </div>
  );
}

function Top10({ api, reveal }: { api: MatchApi; reveal: boolean }) {
  const s = api.state!;
  const pub = s.pub!;
  if (pub.kind !== "top10") return null;
  const myTurn = !reveal && pub.turn === api.me.id;
  const nameOf = (id: string | null) => (id === api.me.id ? "أنت" : id === api.opp.id ? api.opp.name : "");
  const strikes = (id: string) => "❌".repeat(pub.strikes[id] ?? 0) + "⚪".repeat(Math.max(0, TOP10_STRIKES - (pub.strikes[id] ?? 0)));
  return (
    <>
      <h2 className="text-center font-display text-3xl leading-snug">{pub.title}</h2>
      {pub.note && <p className="-mt-2 text-center opacity-70">{pub.note}</p>}
      {!reveal && (
        <p className={`text-center font-display text-2xl ${myTurn ? "text-cardamom" : ""}`}>
          {myTurn ? "🎯 دورك! اكتب جواب تحت" : `⏳ دور ${api.opp.name}…`}
        </p>
      )}
      <div className="flex justify-between text-[15px]">
        <span>أنت {strikes(api.me.id)}</span>
        <span>
          {api.opp.name} {strikes(api.opp.id)}
        </span>
      </div>
      <ol className="grid gap-1.5">
        {pub.slots.map((t, i) => {
          const by = pub.by[i];
          const text = t ?? (reveal ? pub.all?.[i] : null);
          return (
            <li
              key={i}
              className={`flex items-center justify-between rounded-[14px] px-3 py-2 ${t ? "bg-white" : reveal ? "bg-white/50" : "bg-white/40"}`}
              style={by ? { boxShadow: `inset -5px 0 0 ${by === api.me.id ? ME_COLOR : OPP_COLOR}` } : undefined}
            >
              <span className="font-bold">
                {ar(i + 1)}. {text ?? "…"}
              </span>
              <span className="text-[14px] opacity-70">{by ? nameOf(by) : `${ar(slotPoints(i, pub.size))}`}</span>
            </li>
          );
        })}
      </ol>
      {pub.last && !reveal && (
        <p className="text-center text-lg">
          {nameOf(pub.last.id)}: «{pub.last.text}» {pub.last.ok === true ? "✅" : pub.last.ok === "dup" ? "انقالت قبل، جرّب غيرها 🔁" : "❌"}
        </p>
      )}
      {!reveal && (myTurn ? <SendBox key={`${s.round}-${pub.slots.filter(Boolean).length}-${pub.strikes[api.me.id] ?? 0}`} placeholder="جوابك…" button="أرسل" max={40} onSend={(t) => api.act({ type: "answer", round: s.round, value: t })} /> : null)}
      {myTurn && api.opp.bot && <SkipButton onSkip={() => api.act({ type: "skip", round: s.round })} label="ما أعرف، عدّها ⏭️" />}
      {reveal && <PtsLine api={api} />}
    </>
  );
}


/** أونو بـ١ ضد ١: نفس واجهة الجوال، والأفعال تروح للمدير */
function Uno({ api, reveal, secs }: { api: MatchApi; reveal: boolean; secs: number }) {
  const s = api.state!;
  const pub = s.pub!;
  if (pub.kind !== "uno") return null;
  const rid = `duel-${s.seq > 0 ? s.round : 0}`;
  if (reveal) {
    return (
      <div className="flex flex-col gap-3 text-center">
        <p className="font-display text-3xl">{pub.winner === api.me.id ? "خلّصت أوراقك! 🎉" : `${api.opp.name} خلّص أوراقه`}</p>
        {[api.me, api.opp].map((p) => (
          <div key={p.id} className="flex flex-col items-center gap-1 rounded-[18px] bg-white p-2">
            <span className="text-lg">
              {p.id === api.me.id ? "أنت" : p.name}: أوراقك بـ{ar(pub.handPts?.[p.id] ?? 0)} نقطة
            </span>
            <span className="flex flex-wrap justify-center gap-1">
              {(pub.hands[p.id] ?? []).map((c) => (
                <UnoCard key={c.id} card={c} w={30} />
              ))}
            </span>
          </div>
        ))}
        <PtsLine api={api} />
      </div>
    );
  }
  const game: UnoState = {
    kind: "uno",
    phase: "play",
    gameId: "duel",
    rid,
    roundNo: 1,
    players: s.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
    order: s.players.map((p) => p.id),
    dir: 1,
    turn: pub.turn ?? "",
    counts: pub.counts,
    top: pub.top,
    color: pub.color,
    pile: pub.pile,
    pending: pub.pending,
    drew: pub.drew,
    last: pub.last,
    exposed: pub.exposed,
    called: pub.called,
    secsLeft: api.opp.bot ? null : secs,
    stacking: true,
    target: 0,
    scores: s.scores,
    winner: pub.winner ?? null,
    handPts: null,
    hands: null,
  };
  const secret = { kind: "uno-hand" as const, rid, hand: pub.hands[api.me.id] ?? [], drawn: pub.drew === api.me.id ? pub.drawn : null };
  const send = (a: PlayerAction) => {
    const value =
      a.type === "uno-play"
        ? { act: "play", card: a.card, color: a.color ?? null, call: !!a.call }
        : a.type === "uno-draw"
          ? { act: "draw" }
          : a.type === "uno-keep"
            ? { act: "keep" }
            : a.type === "uno-call"
              ? { act: "call" }
              : a.type === "uno-catch"
                ? { act: "catch", target: a.target }
                : null;
    if (value) api.act({ type: "answer", round: s.round, value });
  };
  return (
    <UnoPlayer game={game} secret={secret} myId={api.me.id} send={send} arena={{ oppId: api.opp.id, oppName: api.opp.name }} />
  );
}
