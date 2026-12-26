"use client";

import { useEffect, useState } from "react";
import BalootCard from "@/components/BalootCard";
import { BID_LABEL, MULT_NAME, SUIT_NAME, SUIT_SYM, sideOf } from "@/lib/baloot";
import { type BalootState, type PlayerAction, type PrivateData, ar } from "@/lib/room";
import { Center } from "./PlayerViews";

type Send = (a: PlayerAction) => void;

/** بلوت على الجوال: أوراقك، والشراء، والدبل */
export function BalootPlayer({ game, secret, myId, send }: { game: BalootState; secret: PrivateData; myId: string; send: Send }) {
  const seat = game.seats.findIndex((s) => s.id === myId);
  const mine = secret?.kind === "baloot-hand" && secret.hid === game.hid && secret.seat === seat ? secret : null;
  const [sent, setSent] = useState<string | null>(null);
  const stamp = `${game.hid}-${game.seq}-${game.turn}`;
  const busy = sent === stamp;
  const ask = mine?.ask ?? null;

  useEffect(() => {
    if (ask) navigator.vibrate?.([60, 40, 60]);
  }, [ask, stamp]);

  const act = (m: string) => {
    if (busy) return;
    setSent(stamp);
    navigator.vibrate?.(30);
    send({ type: "baloot", from: myId, hid: game.hid, move: m });
  };

  if (seat < 0) return <Center mood="happy" title="تتفرج 👀" body="البلوت لأربعة، تابع اللعب على الشاشة" />;
  const myTeam = sideOf(seat);
  const partner = game.seats[(seat + 2) % 4];
  const seatName = (i: number) => `${game.seats[i].emoji} ${game.seats[i].name}`;

  if (game.phase === "seat")
    return <Center mood="happy" title="نرتّب الجلسة 🪑" body={`خويك: ${partner.emoji} ${partner.name}`} />;

  if ((game.phase === "hand" || game.phase === "over") && game.result) {
    const r = game.result;
    const won = game.phase === "over" ? game.winner === myTeam : r.winner === myTeam;
    return (
      <Center
        mood={won ? "wow" : "sad"}
        title={game.phase === "over" ? (won ? "كسبتوا البلوت! 🏆" : "خسرتوا هالمرة 😅") : r.kaboot === myTeam ? "كبوت! 🔥" : won ? "جبتوها ✅" : "راحت عليكم 😬"}
        body={`هالتوزيعة: ${ar(r.total[myTeam])} – الصكّة: لكم ${ar(game.scores[myTeam])} ولهم ${ar(game.scores[myTeam === "a" ? "b" : "a"])}`}
      />
    );
  }

  if (!mine) return <Center mood="think" title="نوزّع الورق… 🃏" />;

  const k = game.contract;
  const legal = ask?.type === "play" ? ask.legal : [];
  const status =
    ask?.type === "bid"
      ? game.bidRound === 1
        ? "دورك تشتري؟"
        : "الدورة الثانية: تشتري؟"
      : ask?.type === "double"
        ? game.mult === 1
          ? "تدبّل عليهم؟"
          : "يردّون عليك… ترد؟"
        : ask?.type === "play"
          ? "دورك، العب ورقة 👇"
          : game.turn !== null
            ? `الدور على ${seatName(game.turn)}`
            : "…";

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-2 rounded-[18px] bg-white px-3 py-2">
        <span className="text-[15px]">
          خويك: <b>{partner.emoji} {partner.name}</b>
        </span>
        {k ? (
          <span className="rounded-full bg-coffee px-3 py-0.5 font-bold text-paper">
            {k.type === "sun" ? "صن ☀️" : `حكم ${SUIT_SYM[k.trump!]}`}
            {game.mult > 1 ? ` – ${MULT_NAME[game.mult]}` : ""}
          </span>
        ) : (
          game.flip && (
            <span className="flex items-center gap-1 text-[15px]">
              المكشوفة <BalootCard card={game.flip} w={30} />
            </span>
          )
        )}
      </div>

      <p className={`text-center font-display text-3xl ${ask ? "text-shemagh" : ""}`}>{status}</p>

      {ask?.type === "bid" && (
        <div className="grid grid-cols-2 gap-2">
          {ask.options.map((o) => (
            <button
              key={o}
              type="button"
              disabled={busy}
              onClick={() => act(o)}
              className={`rounded-[18px] px-4 py-3 font-display text-2xl transition disabled:opacity-50 ${o === "pass" ? "bg-white" : o === "sun" ? "bg-saffron" : "bg-mint"}`}
            >
              {o.startsWith("hokm-") ? `حكم ${SUIT_SYM[o.slice(5) as "S"]} ${SUIT_NAME[o.slice(5) as "S"]}` : BID_LABEL[o]}
            </button>
          ))}
        </div>
      )}
      {ask?.type === "double" && (
        <div className="grid grid-cols-2 gap-2">
          {ask.options.map((o) => (
            <button
              key={o}
              type="button"
              disabled={busy}
              onClick={() => act(o)}
              className={`rounded-[18px] px-4 py-3 font-display text-2xl transition disabled:opacity-50 ${o === "nodouble" ? "bg-white" : "bg-shemagh text-white"}`}
            >
              {BID_LABEL[o]}
            </button>
          ))}
        </div>
      )}

      {((mine.declare?.length ?? 0) > 0 || mine.baloot) && (
        <div className="flex flex-wrap justify-center gap-2">
          {(mine.declare?.length ?? 0) > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act("declare")}
              className="pop-in rounded-[18px] bg-saffron px-5 py-2.5 font-display text-2xl disabled:[filter:opacity(0.5)]"
            >
              ✋ مشروع: {mine.declare!.join(" + ")}
            </button>
          )}
          {mine.baloot && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act("baloot")}
              className="pop-in rounded-[18px] bg-saffron px-5 py-2.5 font-display text-2xl disabled:[filter:opacity(0.5)]"
            >
              👑 بلوت
            </button>
          )}
        </div>
      )}
      {(mine.declare?.length ?? 0) > 0 && <p className="-mt-1 text-center text-[14px] opacity-70">أعلنه قبل ما تلعب أول ورقة، وإلا ما ينحسب</p>}

      {game.phase === "play" && game.trick.length > 0 && (
        <div className="flex items-center justify-center gap-1.5 rounded-[18px] bg-[#3f8f4e] px-2 py-2">
          {game.trick.map((p) => (
            <span key={p.card} className="flex flex-col items-center gap-0.5 text-[11px] text-paper">
              <BalootCard card={p.card} w={40} />
              {game.seats[p.seat].name}
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto flex flex-wrap justify-center gap-1.5 pb-2">
        {mine.hand.map((c) => {
          const ok = legal.includes(c);
          return (
            <button
              key={c}
              type="button"
              disabled={!ok || busy}
              onClick={() => act(c)}
              aria-label={c}
              className="rounded-[10px] disabled:cursor-default"
            >
              <BalootCard card={c} w={62} dim={ask?.type === "play" && !ok} lift={ok} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
