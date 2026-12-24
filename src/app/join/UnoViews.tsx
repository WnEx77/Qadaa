"use client";

import { useEffect, useState } from "react";
import UnoCard from "@/components/UnoCard";
import { type PlayerAction, type PrivateData, type UnoState, ar } from "@/lib/room";
import { COLOR_HEX, COLOR_NAMES, UNO_COLORS, type UnoCard as Card, type UnoColor, canPlay, sortHand } from "@/lib/uno";
import { Center } from "./PlayerViews";

type Send = (a: PlayerAction) => void;

/** أونو قعدة على الجوال: أوراقك، وتلعب بالضغط عليها */
export function UnoPlayer({ game, secret, myId, send }: { game: UnoState; secret: PrivateData; myId: string; send: Send }) {
  const mine = secret?.kind === "uno-hand" && secret.rid === game.rid ? secret : null;
  const hand = mine ? sortHand(mine.hand) : [];
  const myTurn = game.phase === "play" && game.turn === myId;
  const [wildFor, setWildFor] = useState<Card | null>(null);
  const [arm, setArm] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const nameOf = (id: string | null) => {
    const p = game.players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "";
  };

  // يهتز لما يجي دورك
  useEffect(() => {
    if (myTurn) navigator.vibrate?.([60, 40, 60]);
  }, [myTurn, game.last?.seq]);

  // بعد كل حركة نفتح الأزرار من جديد
  const stamp = `${game.rid}-${game.last?.seq ?? 0}-${game.turn}-${mine?.drawn ?? ""}`;
  const busy = sent === stamp;
  const act = (a: PlayerAction) => {
    setSent(stamp);
    send(a);
  };

  if (game.phase !== "play") {
    const won = game.winner === myId;
    const pts = game.handPts?.[myId] ?? 0;
    return (
      <Center
        mood={won ? "wow" : "think"}
        title={won ? "خلّصت أوراقك! 🎉" : `${nameOf(game.winner)} خلّص`}
        body={won ? `+${ar(Object.values(game.handPts ?? {}).reduce((a, b) => a + b, 0))} نقطة` : `أوراقك كانت بـ${ar(pts)} نقطة · مجموعك ${ar(game.scores[myId] ?? 0)}`}
      />
    );
  }
  if (!mine) return <Center mood="think" title="نوزّع الأوراق… 🃏" />;

  const playable = (c: Card) => myTurn && (!mine.drawn || c.id === mine.drawn) && canPlay(c, game.top, game.color, game.pending, game.stacking);
  const play = (c: Card, color: UnoColor | null = null) => {
    act({ type: "uno-play", from: myId, rid: game.rid, card: c.id, color, call: arm && hand.length === 2 });
    setArm(false);
    setWildFor(null);
  };
  const tap = (c: Card) => {
    if (!playable(c) || busy) return;
    if (c.kind === "wild" || c.kind === "wild4") setWildFor(c);
    else play(c);
  };
  const someoneExposed = game.exposed && game.exposed !== myId ? game.exposed : null;

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* الكومة والدور */}
      <div className="flex items-center gap-3 rounded-[20px] bg-white px-3 py-2">
        <div className="rounded-[14px] p-1" style={{ background: COLOR_HEX[game.color] }}>
          <UnoCard card={game.top} chosen={game.color} w={44} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-display text-2xl" style={{ color: myTurn ? "#D62839" : undefined }}>
            {myTurn ? "دورك! 🎯" : `الدور على ${nameOf(game.turn)}`}
          </span>
          <span className="text-[15px] opacity-70">
            اللون {COLOR_NAMES[game.color]}
            {game.secsLeft !== null && ` · ⏱️ ${ar(game.secsLeft)}`}
          </span>
        </div>
      </div>

      {game.pending > 0 && myTurn && (
        <p className="pop-in rounded-[18px] bg-shemagh px-4 py-2 text-center text-lg font-bold text-white">
          عليك {ar(game.pending)} ورقات! {game.stacking ? "رد بـ+٢ أو +٤، أو اسحبها" : ""}
        </p>
      )}
      {game.last && !myTurn && (
        <p key={game.last.seq} className="pop-in text-center text-[15px]">
          {nameOf(game.last.by)} {game.last.text}
        </p>
      )}

      {/* أوراقك */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {hand.map((c) => {
          const ok = playable(c);
          return (
            <button
              key={c.id}
              type="button"
              disabled={!ok || busy}
              onClick={() => tap(c)}
              aria-label={ok ? "العب هالورقة" : "ما تنلعب الحين"}
              className={`rounded-[12px] transition ${ok ? "-translate-y-1.5 ring-4 ring-saffron" : ""} ${mine.drawn === c.id ? "ring-shemagh" : ""}`}
            >
              <UnoCard card={c} w={hand.length > 12 ? 52 : 62} dim={myTurn && !ok} />
            </button>
          );
        })}
      </div>
      <p className="text-center text-[15px] opacity-70">عندك {ar(hand.length)} ورقات</p>

      {/* الأزرار */}
      <div className="mt-auto flex flex-col gap-2">
        {someoneExposed && (
          <button
            type="button"
            onClick={() => send({ type: "uno-catch", from: myId, rid: game.rid, target: someoneExposed })}
            className="pop-in rounded-[18px] bg-shemagh py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
          >
            قفطته! {nameOf(someoneExposed)} نسي 👀
          </button>
        )}
        {game.exposed === myId && (
          <button
            type="button"
            onClick={() => send({ type: "uno-call", from: myId, rid: game.rid })}
            className="pop-in rounded-[18px] bg-saffron py-3 font-display text-2xl shadow-[0_5px_0_var(--color-saffron-dark)]"
          >
            باقي وحدة! ☝️ (بسرعة قبل يقفطونك)
          </button>
        )}
        {myTurn && hand.length === 2 && game.exposed !== myId && (
          <button
            type="button"
            onClick={() => setArm((x) => !x)}
            aria-pressed={arm}
            className={`rounded-[18px] py-2.5 font-display text-xl transition ${arm ? "bg-coffee text-paper" : "bg-white"}`}
          >
            {arm ? "☝️ بتقول «باقي وحدة!» مع ورقتك" : "باقي وحدة! ☝️ (اضغطها قبل ما تلعب)"}
          </button>
        )}
        {myTurn && !mine.drawn && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act({ type: "uno-draw", from: myId, rid: game.rid })}
            className="rounded-[18px] bg-coffee py-3 font-display text-2xl text-paper disabled:opacity-50"
          >
            {game.pending > 0 ? `اسحب ${ar(game.pending)} ورقات` : "اسحب ورقة 🃏"}
          </button>
        )}
        {myTurn && mine.drawn && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act({ type: "uno-keep", from: myId, rid: game.rid })}
            className="rounded-[18px] bg-white py-3 font-display text-2xl disabled:opacity-50"
          >
            خلّها عندي وكمّل ←
          </button>
        )}
        {myTurn && mine.drawn && <p className="text-center text-[15px]">سحبت ورقة تنلعب، تقدر تلعبها 👆</p>}
      </div>

      {/* اختيار لون الملوّنة */}
      {wildFor && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-coffee/60 p-4" onClick={() => setWildFor(null)}>
          <div className="pop-in w-full max-w-[420px] rounded-[26px] bg-paper p-5" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-center font-display text-3xl">اختر اللون 🎨</p>
            <div className="grid grid-cols-2 gap-3">
              {UNO_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => play(wildFor, c)}
                  className="rounded-[18px] py-6 font-display text-2xl text-white shadow-[0_4px_0_rgba(59,36,24,.35)]"
                  style={{ background: COLOR_HEX[c] }}
                >
                  {COLOR_NAMES[c]}
                  <span className="block text-base opacity-90">{ar(hand.filter((h) => h.color === c).length)} عندك</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
