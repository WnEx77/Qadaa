"use client";

import { useEffect, useRef, useState } from "react";
import { type EmojiState, type PlayerAction, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import { Center } from "./PlayerViews";

type Send = (a: PlayerAction) => void;

/** خانة كتابة مع زر إرسال: تفضى بعد كل إرسال */
export function SendBox({
  placeholder,
  button,
  onSend,
  max = 60,
  disabled = false,
  keepText = false,
}: {
  placeholder: string;
  button: string;
  onSend: (text: string) => void;
  max?: number;
  disabled?: boolean;
  keepText?: boolean;
}) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const t = text.trim();
        if (!t || disabled) return;
        sfx.pop();
        onSend(t);
        if (!keepText) setText("");
      }}
    >
      <input
        autoFocus
        value={text}
        maxLength={max}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 rounded-[18px] border-4 border-white bg-white px-4 py-3 text-2xl outline-none focus:border-cardamom"
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        className="shrink-0 rounded-[18px] bg-cardamom px-5 font-display text-2xl text-white shadow-[0_4px_0_#2c7a37] active:translate-y-1 active:shadow-none disabled:opacity-40"
      >
        {button}
      </button>
    </form>
  );
}

export function EmojiPlayer({ game, myId, send }: { game: EmojiState; myId: string; send: Send }) {
  const me = game.players.find((p) => p.id === myId);
  const mySolve = game.solved.find((s) => s.id === myId);
  const myMisses = game.misses[myId] ?? 0;
  // «مو هذا» تطلع لما يزيد عدد الغلطات بعد آخر إرسال
  const [sentAt, setSentAt] = useState<{ rid: string; misses: number } | null>(null);
  const wrongNow = sentAt?.rid === game.rid && myMisses > sentAt.misses;
  const buzzed = useRef("");
  useEffect(() => {
    if (wrongNow && buzzed.current !== `${game.rid}-${myMisses}`) {
      buzzed.current = `${game.rid}-${myMisses}`;
      navigator.vibrate?.(80);
    }
  }, [wrongNow, game.rid, myMisses]);

  if (!me) return <Center mood="think" title="اللعبة بدأت 😎" body="تابع من التلفزيون، وتلعب الجاية." />;
  const myScore = game.scores[myId] ?? 0;
  if (game.phase === "over") return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body="الترتيب على التلفزيون 📺" />;
  if (game.phase === "ready" || !game.puzzle) return <Center mood="think" title="عيونك على التلفزيون 👀" body="لغز إيموجي جاي، أول واحد يحله ياخذ أكثر." />;

  if (game.phase === "reveal") {
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="text-6xl" dir="ltr">
          {game.puzzle.emoji}
        </div>
        <p className="font-display text-4xl">{game.answer}</p>
        <p className="text-xl">{mySolve ? "حليتها 👏" : "فاتتك هالمرة 😅"}</p>
        <p className="font-display text-6xl" dir="ltr">
          +{ar(mySolve?.pts ?? 0)}
        </p>
        <p className="opacity-70">مجموعك: {ar(myScore)}</p>
      </div>
    );
  }

  return (
    <div className="anim-in flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between text-[15px]">
        <span>
          لغز {ar(game.index + 1)} من {ar(game.total)} · {game.puzzle.category}
        </span>
        <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
          ⏱️ {ar(game.secsLeft)}
        </span>
      </div>
      <div className="rounded-[24px] bg-white p-4 text-center">
        <div className="text-6xl leading-tight" dir="ltr">
          {game.puzzle.emoji}
        </div>
        {game.puzzle.shape && <p className="mt-2 font-display text-2xl tracking-widest opacity-60">{game.puzzle.shape}</p>}
        {game.puzzle.first && <p className="text-lg">يبدأ بحرف «{game.puzzle.first}»</p>}
      </div>
      {mySolve ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="font-display text-5xl">صح! ✅</p>
          <p className="font-display text-4xl" dir="ltr">
            +{ar(mySolve.pts)}
          </p>
          <p>ننتظر الباقين…</p>
        </div>
      ) : (
        <>
          <SendBox
            key={game.rid}
            placeholder="وش الجواب؟"
            button="أرسل"
            onSend={(text) => {
              setSentAt({ rid: game.rid, misses: myMisses });
              send({ type: "emoji-try", from: myId, rid: game.rid, text });
            }}
          />
          <p className={`text-center text-xl ${wrongNow ? "text-shemagh" : "opacity-70"}`}>
            {wrongNow ? "مو هذا 😅 جرّب ثاني" : "تقدر تحاول كم مرة تبي"}
          </p>
        </>
      )}
    </div>
  );
}
