"use client";

import { useEffect, useRef, useState } from "react";
import { type EmojiState, type LettersState, type LiesState, type PlayerAction, ar } from "@/lib/room";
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

/** خانات «اسم حيوان جماد»: ترسل للشاشة أول بأول */
function LettersForm({ game, myId, send }: { game: LettersState; myId: string; send: Send }) {
  const [vals, setVals] = useState<string[]>(() => game.cats.map(() => ""));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(vals);
  const push = (v: string[]) => send({ type: "letters-fill", from: myId, rid: game.rid, answers: v });
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const change = (i: number, v: string) => {
    const nv = vals.map((x, j) => (j === i ? v.slice(0, 30) : x));
    setVals(nv);
    latest.current = nv;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push(latest.current), 350);
  };
  const full = vals.every((v) => v.trim());
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!full) return;
        push(vals);
        send({ type: "letters-stop", from: myId, rid: game.rid });
        sfx.pop();
      }}
    >
      {game.cats.map((c, i) => (
        <label key={c} className="flex items-center gap-2 rounded-[16px] bg-white px-3 py-1.5 focus-within:ring-4 focus-within:ring-cardamom">
          <span className="w-16 shrink-0 text-lg font-bold">{c}</span>
          <input
            value={vals[i]}
            onChange={(e) => change(i, e.target.value)}
            onBlur={() => push(latest.current)}
            placeholder={`${c} بحرف ${game.letter}`}
            aria-label={c}
            enterKeyHint="next"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-2xl outline-none"
          />
        </label>
      ))}
      <button
        type="submit"
        disabled={!full || !!game.stopBy}
        className="mt-1 h-14 rounded-[18px] bg-shemagh font-display text-2xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-40"
      >
        {game.stopBy ? "الوقت ينتهي ⏳" : full ? "خلصت! وقّف الباقين ✋" : "عبّ كل الخانات عشان توقّفهم"}
      </button>
    </form>
  );
}

export function LettersPlayer({ game, myId, send }: { game: LettersState; myId: string; send: Send }) {
  const me = game.players.find((p) => p.id === myId);
  if (!me) return <Center mood="think" title="اللعبة بدأت ✍️" body="تابع من التلفزيون، وتلعب الجاية." />;
  const myScore = game.scores[myId] ?? 0;
  if (game.phase === "over") return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body="الترتيب على التلفزيون 📺" />;
  if (game.phase === "ready" || !game.letter) return <Center mood="think" title="جهّز أصابعك ✍️" body={`الخانات: ${game.cats.join("، ")}`} />;

  if (game.phase === "write") {
    const stopper = game.stopBy && game.stopBy !== myId ? game.players.find((p) => p.id === game.stopBy) : null;
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-shemagh font-display text-5xl text-white">{game.letter}</span>
          {stopper && <span className="rounded-full bg-saffron px-3 py-1 text-lg font-bold">✋ {stopper.name} خلّص!</span>}
          <span className={`rounded-full px-3 py-1 font-display text-2xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
        </div>
        <LettersForm key={game.rid} game={game} myId={myId} send={send} />
      </div>
    );
  }

  const mine = game.answers?.[myId] ?? [];
  const roundTotal = game.points ? game.cats.reduce((n, _, ci) => n + (game.points?.[`${myId}:${ci}`] ?? 0), 0) : null;
  return (
    <div className="anim-in flex min-h-0 flex-1 flex-col gap-2">
      <p className="text-center text-xl">{game.phase === "review" ? "الشاشة تراجع الأجوبة… 🧐" : "نقاط الجولة"}</p>
      {game.cats.map((c, ci) => {
        const text = (mine[ci] ?? "").trim();
        const bad = game.rejected.includes(`${myId}:${ci}`);
        const pts = game.points?.[`${myId}:${ci}`];
        return (
          <div key={c} className={`flex items-center justify-between rounded-[16px] px-4 py-2 text-xl ${!text ? "bg-white opacity-60" : bad ? "bg-rose" : "bg-mint"}`}>
            <span>
              <b>{c}:</b> <span className={bad ? "line-through" : ""}>{text || "—"}</span>
            </span>
            {pts !== undefined && (
              <span className="font-display text-2xl" dir="ltr">
                +{ar(pts)}
              </span>
            )}
          </div>
        );
      })}
      {roundTotal !== null && (
        <p className="mt-2 text-center font-display text-5xl" dir="ltr">
          +{ar(roundTotal)}
        </p>
      )}
      <p className="text-center opacity-70">مجموعك: {ar(myScore)}</p>
    </div>
  );
}

export function LiesPlayer({ game, myId, send }: { game: LiesState; myId: string; send: Send }) {
  const [mine, setMine] = useState<{ rid: string; text: string } | null>(null);
  const [picked, setPicked] = useState<{ rid: string; id: string } | null>(null);
  const me = game.players.find((p) => p.id === myId);
  if (!me) return <Center mood="think" title="اللعبة بدأت 🤥" body="تابع من التلفزيون، وتلعب الجاية." />;
  const myScore = game.scores[myId] ?? 0;
  if (game.phase === "over") return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body="الترتيب على التلفزيون 📺" />;
  if (game.phase === "ready" || !game.question) return <Center mood="think" title="عيونك على التلفزيون 👀" body="معلومة غريبة جاية. اكتب كذبة تقنعهم فيها!" />;
  const q = game.question.text.replace("____", "…؟…");
  const hit = game.truthHits.includes(myId);
  const myLie = mine?.rid === game.rid ? mine.text : null;

  if (game.phase === "write") {
    const done = game.submittedIds.includes(myId) && !hit;
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between text-[15px]">
          <span>
            سؤال {ar(game.index + 1)} من {ar(game.total)} · {game.question.category}
          </span>
          <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
        </div>
        <p className="rounded-[20px] bg-white p-4 text-center text-xl font-medium leading-relaxed">{q}</p>
        {done ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <p className="font-display text-4xl">كذبتك جاهزة 😏</p>
            {myLie && <p className="text-2xl">«{myLie}»</p>}
            <p>
              كتبوا {ar(game.submittedIds.length)} من {ar(game.players.length)}…
            </p>
          </div>
        ) : (
          <>
            {hit && <p className="pop-in rounded-[16px] bg-saffron p-3 text-center text-lg font-bold">كتبت الجواب الصح! 😅 اكتب كذبة ثانية عشان ما تكشفه</p>}
            <SendBox
              key={`${game.rid}-${hit}`}
              placeholder="اكتب كذبة مقنعة"
              button="ثبّت"
              max={50}
              onSend={(text) => {
                setMine({ rid: game.rid, text });
                send({ type: "lies-write", from: myId, rid: game.rid, text });
              }}
            />
            <p className="text-center opacity-70">نقاطك تزيد مع كل واحد يصدّق كذبتك</p>
          </>
        )}
      </div>
    );
  }

  const choice = picked?.rid === game.rid ? picked.id : null;
  if (game.phase === "vote") {
    const voted = choice || game.votedIds.includes(myId);
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">وش الصح؟ 🤔</span>
          <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
        </div>
        <p className="text-center text-lg">{q}</p>
        <div className="flex flex-col gap-2 overflow-auto">
          {(game.options ?? [])
            .filter((o) => !o.authors.includes(myId))
            .map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={!!voted}
                onClick={() => {
                  setPicked({ rid: game.rid, id: o.id });
                  send({ type: "lies-vote", from: myId, rid: game.rid, option: o.id });
                  sfx.pop();
                }}
                className={`rounded-[18px] px-4 py-3.5 text-start text-2xl font-medium transition ${choice === o.id ? "bg-cardamom text-white" : "bg-white disabled:opacity-50"}`}
              >
                {o.text}
              </button>
            ))}
        </div>
        {voted && <p className="text-center">صوّتت ✅ ننتظر الباقين…</p>}
      </div>
    );
  }

  const myVote = game.votes?.[myId];
  const right = myVote === game.truthId;
  const myOpt = game.options?.find((o) => o.authors.includes(myId));
  const fooled = myOpt ? Object.entries(game.votes ?? {}).filter(([v, c]) => c === myOpt.id && v !== myId).length : 0;
  const truth = game.options?.find((o) => o.id === game.truthId);
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <p className="text-lg opacity-70">الحقيقة</p>
      <p className="font-display text-4xl">✅ {truth?.text}</p>
      <p className="text-xl">{!myVote ? "ما صوّتت 😴" : right ? "لقطتها! 👏" : "انضحك عليك 😅"}</p>
      {myOpt && <p className="text-xl">{fooled ? `صدّق كذبتك ${ar(fooled)} 😏` : "محد صدّق كذبتك"}</p>}
      <p className="font-display text-6xl" dir="ltr">
        +{ar(game.points?.[myId] ?? 0)}
      </p>
      <p className="opacity-70">مجموعك: {ar(myScore)}</p>
    </div>
  );
}
