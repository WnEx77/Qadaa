"use client";

import { useEffect, useRef, useState } from "react";
import { bigText, guessScore, offText, parseNumber } from "@/lib/guess";
import { type GuessState, type PlayerAction, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import { Center } from "./PlayerViews";

type Send = (a: PlayerAction) => void;

const MULTS = [
  { v: 1, label: "—" },
  { v: 1e3, label: "ألف" },
  { v: 1e6, label: "مليون" },
  { v: 1e9, label: "مليار" },
];

/** خانة الرقم مع أزرار ألف ومليون ومليار عشان ما يعد الأصفار */
function GuessInput({ unit, onSend, secsLeft }: { unit: string; onSend: (v: number) => void; secsLeft: number }) {
  const [raw, setRaw] = useState("");
  const [mult, setMult] = useState(1);
  const base = parseNumber(raw);
  const value = base !== null ? base * mult : null;

  // كتب رقم وما ثبّت: آخر ثانيتين ينرسل لحاله بدل ما ياخذ صفر
  const sent = useRef(false);
  useEffect(() => {
    if (value !== null && !sent.current && secsLeft > 0 && secsLeft <= 2) {
      sent.current = true;
      onSend(value);
    }
  }, [value, secsLeft, onSend]);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (value === null || sent.current) return;
        sent.current = true;
        sfx.pop();
        onSend(value);
      }}
    >
      <label className="flex items-center gap-2 rounded-[20px] border-4 border-white bg-white px-4 py-2 focus-within:border-cardamom">
        <input
          autoFocus
          inputMode="decimal"
          dir="ltr"
          aria-label={`تخمينك بـ${unit}`}
          placeholder="٠"
          value={raw}
          onChange={(e) => setRaw(e.target.value.slice(0, 18))}
          className="min-w-0 flex-1 bg-transparent text-end font-display text-4xl outline-none"
        />
        <span className="shrink-0 text-lg opacity-70">
          {mult > 1 ? MULTS.find((m) => m.v === mult)?.label + " " : ""}
          {unit}
        </span>
      </label>
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="المضاعف">
        {MULTS.map((m) => (
          <button
            key={m.v}
            type="button"
            role="radio"
            aria-checked={mult === m.v}
            onClick={() => setMult(m.v)}
            className={`rounded-2xl py-3 text-lg font-bold ${mult === m.v ? "bg-coffee text-paper" : "bg-white"}`}
          >
            {m.v === 1 ? "بدون" : `× ${m.label}`}
          </button>
        ))}
      </div>
      <p className="min-h-7 text-center text-xl">{value !== null ? `= ${bigText(value)} ${unit}` : raw ? "اكتب رقم صحيح 🙏" : ""}</p>
      <button
        type="submit"
        disabled={value === null}
        className="h-16 rounded-[20px] bg-cardamom font-display text-3xl text-white shadow-[0_5px_0_#2c7a37] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
      >
        ثبّت تخميني 🎯
      </button>
    </form>
  );
}

export function GuessPlayer({ game, myId, send }: { game: GuessState; myId: string; send: Send }) {
  const [picked, setPicked] = useState<{ rid: string; v: number } | null>(null);
  const mine = picked?.rid === game.rid ? picked.v : null;
  const myScore = game.scores[myId] ?? 0;
  const me = game.players.find((p) => p.id === myId);

  if (!me) return <Center mood="think" title="اللعبة بدأت 🔢" body="تابع من التلفزيون، وتلعب الجاية." />;
  if (game.phase === "over") {
    return game.teams ? (
      <Center mood="wow" title="خلصت! 🏆" body={`فريقك جاب ${ar(game.teamScores[me.team ?? "a"])} – النتيجة على التلفزيون 📺`} />
    ) : (
      <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body={`من ${ar(game.total * 10)} – الترتيب على التلفزيون 📺`} />
    );
  }
  if (game.phase === "ready" || !game.question) {
    return <Center mood="think" title="عيونك على التلفزيون 👀" body="سؤال جاي، وجوابه رقم. خمّن أقرب رقم تقدر عليه." />;
  }

  if (game.phase === "reveal") {
    const g = game.guesses?.[myId] ?? mine;
    const a = game.answer ?? 0;
    const pts = game.points?.[myId] ?? (g ? guessScore(g, a) : 0);
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <p className="text-lg opacity-70">الجواب</p>
        <p className="font-display text-5xl">
          ⭐ {bigText(a)} <span className="text-2xl">{game.question.unit}</span>
        </p>
        <p className="text-xl">{g ? `خمّنت ${bigText(g)} – ${offText(g, a)}` : "ما لحقت تخمّن 😅"}</p>
        <p className="font-display text-6xl" dir="ltr">
          +{ar(pts)}
        </p>
        <p className="opacity-70">مجموعك: {ar(myScore)}</p>
      </div>
    );
  }

  const done = mine !== null || game.submittedIds.includes(myId);
  return (
    <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center justify-between text-[15px]">
        <span>
          سؤال {ar(game.index + 1)} من {ar(game.total)} · {game.question.category}
        </span>
        <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
          ⏱️ {ar(game.secsLeft)}
        </span>
      </div>
      <p className="text-center text-xl font-medium leading-relaxed">{game.question.text}</p>
      {done ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="font-display text-4xl">ثبّتت 🎯</p>
          {mine !== null && (
            <p className="text-xl">
              {bigText(mine)} {game.question.unit}
            </p>
          )}
          <p>
            خمّنوا {ar(game.submittedIds.length)} من {ar(game.players.length)}، ننتظر الباقين…
          </p>
        </div>
      ) : (
        <GuessInput
          key={game.rid}
          unit={game.question.unit}
          secsLeft={game.secsLeft}
          onSend={(v) => {
            setPicked({ rid: game.rid, v });
            send({ type: "guess-pick", from: myId, rid: game.rid, value: v });
          }}
        />
      )}
    </div>
  );
}
