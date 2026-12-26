"use client";

import { clueHitsBoard } from "@/lib/codenames-clue";
import { sfx } from "@/lib/sound";
import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import Dallool from "@/components/Dallool";
import { SUPPORT_URL } from "@/lib/games";
import { CN_STYLE } from "@/lib/codenames";
import {
  type BoardState,
  type CnColor,
  type CodenamesState,
  type HiveState,
  type MafiaRole,
  type MafiaState,
  type FastestState,
  type PlayerAction,
  type RoomState,
  type TeamId,
  type Top10State,
  GAME_TITLES,
  ar,
} from "@/lib/room";

type Send = (a: PlayerAction) => void;
export type PresenterInfo = { question: string | null; answer: string | null };

const OPTION_STYLES = [
  { mark: "🐪", cls: "bg-saffron text-coffee", tilt: "-rotate-[1.5deg]" },
  { mark: "🌴", cls: "bg-cardamom text-white", tilt: "rotate-[1.5deg]" },
  { mark: "☕", cls: "bg-shemagh text-white", tilt: "rotate-1" },
  { mark: "🌙", cls: "bg-coffee text-paper", tilt: "-rotate-1" },
];

export function Center({
  mood,
  title,
  body,
}: {
  mood: "happy" | "wow" | "think" | "sad";
  title: string;
  body?: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <Dallool mood={mood} className="h-[210px] w-[178px]" />
      <p className="font-display text-4xl">{title}</p>
      {body && <p className="text-lg">{body}</p>}
    </div>
  );
}

export function PickingView({ starting = false }: { starting?: boolean }) {
  return (
    <Center
      mood="think"
      title={starting ? "دلّول يجهّز اللعبة… 🎲" : "نختار اللعبة… 🎲"}
      body="عيونكم على التلفزيون."
    />
  );
}

export function FastestPlayer({
  game,
  myId,
  send,
}: {
  game: FastestState;
  myId: string;
  send: Send;
}) {
  const [picked, setPicked] = useState<{ q: string; option: number } | null>(
    null,
  );
  const myPick = picked?.q === game.questionId ? picked.option : null;
  const answered = myPick !== null || game.answeredIds.includes(myId);
  const myTotal = game.scores[myId] ?? 0;

  if (game.phase === "read") {
    return (
      <>
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <span className="text-sm font-medium">
            سؤال {ar(game.index + 1)} من {ar(game.total)} – {game.category}
          </span>
          <p className="font-display text-4xl leading-snug">{game.question}</p>
          <span className="text-lg">الخيارات جاية… جهّز إصبعك ☝️</span>
          <div className="h-3 w-full overflow-hidden rounded-full bg-coffee/10">
            <div className="read-bar h-full rounded-full bg-saffron" />
          </div>
        </div>
        <MyScore score={myTotal} />
      </>
    );
  }

  if (game.phase === "countdown") {
    return (
      <>
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <span className="text-xl">السؤال الجاي بعد</span>
          <span
            key={game.countdown}
            className="count-pop font-display text-[120px] leading-none text-shemagh"
          >
            {ar(game.countdown)}
          </span>
        </div>
        <MyScore score={myTotal} />
      </>
    );
  }

  if (game.phase === "reveal") {
    const got = game.roundPoints[myId];
    const correct = myPick !== null && myPick === game.correctIndex;
    return (
      <>
        <RevealBuzz key={game.questionId} good={correct} />
        <div
          aria-hidden
          className={`pointer-events-none fixed inset-0 -z-10 transition-colors duration-500 ${correct ? "bg-mint" : myPick === null ? "" : "bg-rose"}`}
        />
        <Center
          mood={correct ? "wow" : "sad"}
          title={
            correct
              ? `صح عليك! +${ar(got ?? 0)} 🔥`
              : myPick === null
                ? "ما لحقت 😅"
                : "قريبة… بس لا 😅"
          }
          body={
            game.correctIndex !== null
              ? `الجواب: ${OPTION_STYLES[game.correctIndex].mark} ${game.options[game.correctIndex]}`
              : undefined
          }
        />
        <MyScore score={myTotal} />
      </>
    );
  }

  if (answered) {
    const st = myPick !== null ? OPTION_STYLES[myPick] : null;
    return (
      <>
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <span className="font-display text-3xl">تم! ✅</span>
          {st && myPick !== null && (
            <div className={`pop-in flex w-full max-w-[320px] flex-col items-center gap-1 rounded-[26px] p-5 ${st.cls}`}>
              <span className="text-sm opacity-80">اخترت</span>
              <span className="text-4xl leading-none">{st.mark}</span>
              <span className="font-display text-2xl leading-tight">{game.options[myPick]}</span>
            </div>
          )}
          <span className="text-lg">ننتظر الباقين… عيونك على التلفزيون.</span>
        </div>
        <MyScore score={myTotal} />
      </>
    );
  }

  return (
    <>
      <p className="text-center font-medium">
        سؤال {ar(game.index + 1)} من {ar(game.total)} – السؤال على التلفزيون 👀
      </p>
      <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-3">
        {game.options.map((o, i) => {
          const st = OPTION_STYLES[i];
          return (
            <button
              style={{ animationDelay: `${i * 60}ms` }}
              key={o}
              type="button"
              onClick={() => {
                setPicked({ q: game.questionId, option: i });
                navigator.vibrate?.(30);
                sfx.tap();
                send({
                  type: "answer",
                  from: myId,
                  questionId: game.questionId,
                  option: i,
                });
              }}
              className={`pop-in flex flex-col items-center justify-center gap-2 rounded-[26px] p-3 ${st.cls} ${st.tilt} active:scale-95`}
            >
              <span className="text-5xl leading-none">{st.mark}</span>
              <span className="font-display text-2xl leading-tight">{o}</span>
            </button>
          );
        })}
      </div>
      <MyScore score={myTotal} />
    </>
  );
}

/** اهتزاز لحظة كشف الجواب: قصير للصح، ونبضتين للغلط */
function RevealBuzz({ good }: { good: boolean }) {
  useEffect(() => {
    navigator.vibrate?.(good ? [40] : [60, 80, 60]);
  }, [good]);
  return null;
}

function MyScore({ score }: { score: number }) {
  return (
    <div className="flex items-center justify-between rounded-[18px] bg-mint px-4 py-2.5">
      <span className="font-medium">نقاطك ⭐</span>
      <span className="font-display text-3xl">{ar(score)}</span>
    </div>
  );
}

export function BoardPlayer({
  game,
  room,
  isPresenter,
  presenter,
  myId,
  send,
  myTeam = null,
}: {
  game: BoardState;
  room: RoomState;
  isPresenter: boolean;
  presenter: PresenterInfo | null;
  myId: string;
  send: Send;
  /** فريق هالجوال (عشان الفريق الخسران ما يشوف وجه فرحان) */
  myTeam?: TeamId | null;
}) {
  const name = (t: TeamId) => {
    const x = room.teams.find((y) => y.id === t)!;
    return `${x.emoji} ${x.name}`;
  };

  const scores = (
    <div className="grid grid-cols-2 gap-3">
      {(["a", "b"] as TeamId[]).map((t) => (
        <div
          key={t}
          className={`flex flex-col items-center rounded-[18px] p-2.5 ${t === "a" ? "bg-saffron" : "bg-mint"} ${game.turn === t ? "ring-[3px] ring-coffee" : ""}`}
        >
          <span className="text-sm">{name(t)}</span>
          <span className="font-display text-3xl">{ar(game.scores[t])}</span>
        </div>
      ))}
    </div>
  );

  if (isPresenter && game.phase === "question" && game.current) {
    return (
      <>
        <div className="-rotate-1 rounded-[18px] bg-shemagh px-4 py-2 text-center font-medium text-white">
          🎤 أنت المقدّم
        </div>
        <div className="flex flex-col gap-3 rounded-[26px] bg-white p-5">
          <span className="text-sm">
            {game.categories[game.current.cat].emoji}{" "}
            {game.categories[game.current.cat].name} – {ar(game.current.value)}
            {game.current.doubled ? " – ✖️٢" : ""}
            {game.current.allin ? " – 🎯 ×٣" : ""}
            {game.current.two ? " – ✌️ جوابين" : ""}
          </span>
          <p className="font-display text-2xl leading-snug">
            {presenter?.question ?? game.current.question}
          </p>
          <p className="rounded-2xl bg-cardamom px-4 py-2 font-display text-2xl text-white">
            ✅ {presenter?.answer ?? "…"}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          {(["a", "b"] as TeamId[]).map((t) => (
            <button
              key={t}
              type="button"
              disabled={game.current?.blocked === t}
              onClick={() => send({ type: "judge", from: myId, winner: t })}
              className={`h-14 rounded-2xl font-display text-2xl ${t === "a" ? "bg-saffron" : "bg-mint"} disabled:opacity-40`}
            >
              ✅ {name(t)} جاوبوا صح
            </button>
          ))}
          <button
            type="button"
            onClick={() => send({ type: "judge", from: myId, winner: "none" })}
            className="h-14 rounded-2xl bg-white font-display text-2xl"
          >
            ❌ محد جاوب
          </button>
          {!game.answer && (
            <button
              type="button"
              onClick={() => send({ type: "reveal", from: myId })}
              className="h-12 rounded-2xl"
            >
              👀 اكشف الجواب على الشاشة
            </button>
          )}
        </div>
      </>
    );
  }

  const title =
    game.phase === "loading"
      ? "دلّول يجهّز اللوحة 🎯"
      : game.phase === "choose"
      ? "الفرق تختار وسائلها 🧰"
      : game.phase === "pick"
      ? `دور ${name(game.turn)} يختارون`
      : game.phase === "question"
        ? game.timeUp
          ? "⏰ خلص الوقت!"
          : `${name(game.turn)} يجاوبون`
        : game.lastResult?.winner && game.lastResult.winner !== "none"
          ? game.lastResult.winner !== game.turn
            ? `${name(game.lastResult.winner)} سرقوها 🦊 +${ar(game.lastResult.points)}`
            : `${name(game.lastResult.winner)} +${ar(game.lastResult.points)} 🔥`
          : "محد جابها 😅";
  // الحفرة أو كل شي أو لا شي: نقاط انخصمت من فريق
  const lost = (["a", "b"] as TeamId[]).filter((t) => (game.lastResult?.deltas?.[t] ?? 0) < 0);

  return (
    <>
      {isPresenter && (
        <div className="rounded-[18px] bg-shemagh px-4 py-2 text-center font-medium text-white">
          🎤 أنت المقدّم: الأسئلة تطلع هنا
        </div>
      )}
      <Center
        mood={
          game.phase !== "reveal"
            ? "think"
            : !myTeam || !game.lastResult || game.lastResult.winner === "none"
              ? "wow"
              : game.lastResult.winner === myTeam
                ? "wow"
                : "sad"
        }
        title={
          game.phase === "reveal" && myTeam && game.lastResult?.winner && game.lastResult.winner !== "none" && game.lastResult.winner !== myTeam
            ? `${name(game.lastResult.winner)} أخذوها 😤 +${ar(game.lastResult.points)}`
            : title
        }
        body={
          game.phase === "reveal" && lost.length
            ? lost.map((t) => `${name(t)} −${ar(-(game.lastResult!.deltas![t]))}`).join(" – ") + " 🕳️"
            : "عيونكم على التلفزيون 📺"
        }
      />
      {scores}
    </>
  );
}

export function ResultsPlayer({
  room,
  myTeam,
  myId,
}: {
  room: RoomState;
  /** null = المقدّم: ما له فريق، يشوف مين فاز بس */
  myTeam: TeamId | null;
  myId: string | null;
}) {
  if (room.results?.solo) return <SoloResults room={room} myId={myId} />;
  return <TeamResults room={room} myTeam={myTeam} />;
}

function TeamResults({
  room,
  myTeam,
}: {
  room: RoomState;
  myTeam: TeamId | null;
}) {
  const r = room.results!;
  const none = !!r.noWinner;
  const tie = !none && !r.winnerTeam && r.teamScores.a === r.teamScores.b;
  const winner: TeamId =
    r.winnerTeam ?? (r.teamScores.a > r.teamScores.b ? "a" : "b");
  const won = !none && !tie && winner === myTeam;
  const t = (id: TeamId) => room.teams.find((x) => x.id === id)!;
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const text = `قعدة ${GAME_TITLES[r.kind]}\n${t("a").emoji} ${t("a").name} ${ar(r.teamScores.a)} – ${t("b").emoji} ${t("b").name} ${ar(r.teamScores.b)}\n${window.location.origin}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      /* ألغى المشاركة */
    }
  };

  return (
    <>
      <Center
        mood={won || tie || none || !myTeam ? "wow" : "sad"}
        title={
          none
            ? "محد وصّلها هالمرة 😅"
            : tie
            ? "تعادل! 🤝"
            : !myTeam
              ? `${t(winner).emoji} ${t(winner).name} فازوا! 🏆`
              : won
                ? "فزتوا! 🏆"
                : "المرة الجاية لكم 💪"
        }
        body={`${t("a").emoji} ${ar(r.teamScores.a)} – ${t("b").emoji} ${ar(r.teamScores.b)}`}
      />
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={share}
          className="h-14 rounded-2xl bg-white font-display text-2xl"
        >
          {copied ? "انتسخت ✅" : "📤 شارك النتيجة"}
        </button>
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-14 items-center justify-center rounded-2xl bg-saffron font-display text-2xl"
        >
          ☕ قهووا دلّول
        </a>
        <a
          href="/feedback"
          target="_blank"
          className="flex h-12 items-center justify-center rounded-2xl bg-sand text-lg font-bold"
        >
          💬 قول رأيك بقعدة
        </a>
      </div>
    </>
  );
}

/* ———————————— برا السالفة ———————————— */

export function OutsiderPlayer({
  game,
  room,
  card,
  myId,
  send,
}: {
  game: import("@/lib/room").OutsiderState;
  room: RoomState;
  card: Extract<
    import("@/lib/room").PrivateData,
    { kind: "outsider-card" }
  > | null;
  myId: string;
  send: Send;
}) {
  // البطاقة تنفتح بمرحلة وحدة بس: أول ما تتغير المرحلة تتسكّر لحالها
  const [shownIn, setShownIn] = useState<string | null>(null);
  const shown = shownIn === game.phase;
  const setShown = (v: boolean | ((x: boolean) => boolean)) =>
    setShownIn((cur) => ((typeof v === "function" ? v(cur === game.phase) : v) ? game.phase : null));
  const [voted, setVoted] = useState<{ round: number; id: string } | null>(
    null,
  );
  const [guessed, setGuessed] = useState<string | null>(null);
  /** لو فيه اثنين برا السالفة: يختار اثنين وبعدين يثبّت */
  const [picked, setPicked] = useState<{ round: number; ids: string[] }>({ round: -1, ids: [] });
  const inRound = game.players.some((p) => p.id === myId);
  const ready = game.readyIds.includes(myId);
  const others = game.players.filter((p) => p.id !== myId);
  void room;

  if (!inRound)
    return (
      <Center
        mood="think"
        title="الجولة بدأت 👀"
        body="تابع من التلفزيون، وتلعب الجولة الجاية."
      />
    );

  if (game.phase === "cards") {
    return (
      <>
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          className={`flex flex-1 flex-col items-center justify-center gap-3 rounded-[30px] p-6 text-center ${shown ? "bg-white" : "bg-coffee text-paper"}`}
        >
          {!shown ? (
            <>
              <span className="text-7xl">🤫</span>
              <span className="font-display text-3xl">اضغط تشوف بطاقتك</span>
              <span>خلّ الجوال لك بس!</span>
            </>
          ) : card?.insider ? (
            <>
              <span className="text-lg">السالفة ({card.category}):</span>
              <span className="font-display text-6xl">{card.word}</span>
              <span>اضغط مرة ثانية عشان تخفيها</span>
            </>
          ) : card ? (
            <>
              <span className="text-7xl">🕵️</span>
              <span className="font-display text-4xl">أنت برا السالفة!</span>
              <span className="text-lg">
                الفئة: {card.category}. حاول تعرف السالفة من أسئلتهم، ولا تنكشف
                😏
              </span>
            </>
          ) : (
            <span className="font-display text-3xl">ننتظر البطاقة…</span>
          )}
        </button>
        <button
          type="button"
          disabled={ready || !card}
          onClick={() => {
            setShown(false);
            send({ type: "ready", from: myId });
          }}
          className="h-14 rounded-2xl bg-white font-display text-2xl disabled:opacity-50"
        >
          {ready ? "✅ جاهز" : "شفتها، جاهز 👍"}
        </button>
      </>
    );
  }

  if (game.phase === "ask") {
    const mine =
      game.ask?.from === myId
        ? "دورك تسأل! 🎤"
        : game.ask?.to === myId
          ? "انسألت! جاوب 😄"
          : "اسمعوا زين 👂";
    return (
      <>
        <Center mood="think" title={mine} body="عيونكم على التلفزيون." />
        <button
          type="button"
          onPointerDown={() => setShown(true)}
          onPointerUp={() => setShown(false)}
          onPointerLeave={() => setShown(false)}
          onPointerCancel={() => setShown(false)}
          onContextMenu={(e) => e.preventDefault()}
          className="h-12 select-none rounded-2xl bg-white"
        >
          {shown
            ? card?.insider
              ? `السالفة: ${card.word}`
              : "أنت برا السالفة 🕵️"
            : "👀 اضغط مطوّل تتذكّر بطاقتك"}
        </button>
      </>
    );
  }

  if (game.phase === "vote") {
    const round = game.voteRound ?? 0;
    const done = voted?.round === round || game.votedIds.includes(myId);
    if (done)
      return <Center mood="think" title="صوّتت ✅" body="ننتظر الباقين…" />;
    const choices = game.candidates
      ? others.filter((p) => game.candidates!.includes(p.id))
      : others;
    const need = Math.max(1, Math.min(game.picks ?? 1, choices.length));
    if (need > 1) {
      const sel = picked.round === round ? picked.ids : [];
      return (
        <>
          <p className="font-display text-3xl">
            {game.candidates ? "⚖️ تعادل! صوّت مرة ثانية" : "مين الاثنين برا السالفة؟ 🕵️🕵️"}
          </p>
          <p className="text-lg">اختر {need === 2 ? "اثنين" : ar(need)}، وبعدين ثبّت ({ar(sel.length)} من {ar(need)})</p>
          <div className="flex flex-col gap-2">
            {choices.map((p) => {
              const on = sel.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setPicked({
                      round,
                      ids: on ? sel.filter((x) => x !== p.id) : sel.length < need ? [...sel, p.id] : sel,
                    })
                  }
                  className={`h-14 rounded-2xl text-xl font-medium active:scale-95 ${on ? "bg-cardamom text-white" : "bg-white"}`}
                >
                  {on ? "✅ " : ""}
                  {p.emoji} {p.name}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={sel.length < need}
            onClick={() => {
              setVoted({ round, id: sel.join(",") });
              for (const id of sel) send({ type: "vote", from: myId, target: id });
            }}
            className="h-14 rounded-2xl bg-shemagh text-xl font-bold text-white disabled:opacity-40"
          >
            ثبّت صوتي 🗳️
          </button>
        </>
      );
    }
    return (
      <>
        <p className="font-display text-3xl">
          {game.candidates ? "⚖️ تعادل! صوّت مرة ثانية" : "مين برا السالفة؟ 🗳️"}
        </p>
        <div className="flex flex-col gap-2">
          {choices.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setVoted({ round, id: p.id });
                send({ type: "vote", from: myId, target: p.id });
              }}
              className="h-14 rounded-2xl bg-white text-xl font-medium active:scale-95"
            >
              {p.emoji} {p.name}
            </button>
          ))}
        </div>
      </>
    );
  }

  const iAmOutsider = !!game.outsiderIds?.includes(myId);
  const iWasCaught = !!game.caughtIds?.includes(myId);
  if (game.phase === "guess" && iAmOutsider && game.guessOptions) {
    if (guessed || game.guessedIds.includes(myId))
      return (
        <Center
          mood="think"
          title={guessed ? `خمّنت: ${guessed}` : "خمّنت ✅"}
          body="النتيجة على التلفزيون 📺"
        />
      );
    return (
      <>
        <p className="font-display text-3xl">
          {iWasCaught
            ? "كشفوك! خمّن السالفة وتفوز 🤔"
            : "ما كشفوك 😎 خمّن السالفة وخذ نقاط زيادة"}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {game.guessOptions.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                setGuessed(w);
                send({ type: "guess", from: myId, word: w });
              }}
              className="h-16 rounded-2xl bg-saffron font-display text-2xl active:scale-95"
            >
              {w}
            </button>
          ))}
        </div>
      </>
    );
  }

  // كل واحد برا السالفة: فاز لو ما انكشف أو خمّنها صح
  const outs = game.outsiderIds ?? [];
  const caughtCount = game.caughtIds?.length ?? 0;
  const iWon = !iWasCaught || game.guessResults?.[myId] === true;
  const allEscaped =
    outs.length > 0 &&
    outs.every(
      (id) => !game.caughtIds?.includes(id) || game.guessResults?.[id] === true,
    );
  return (
    <Center
      mood={
        game.phase === "done"
          ? iAmOutsider
            ? iWon
              ? "wow"
              : "sad"
            : allEscaped
              ? "sad"
              : "wow"
          : "wow"
      }
      title={
        iAmOutsider
          ? game.phase !== "done"
            ? "كنت برا السالفة 🕵️"
            : !iWasCaught
              ? "فلت منهم وفزت! 😎"
              : iWon
                ? "انكشفت، بس خمّنتها وفزت! 😎"
                : "انكشفت 😅"
          : game.phase === "done" && allEscaped && caughtCount > 0
            ? "انكشف، بس خمّن السالفة! 😱"
            : caughtCount === 0
            ? outs.length > 1
              ? "فلتوا منكم! 😂"
              : "فلت منكم! 😂"
            : caughtCount < outs.length
              ? "كشفتوا واحد منهم! 😏"
              : outs.length > 1
                ? "كشفتوهم! 🎉"
                : "كشفتوه! 🎉"
      }
      body={game.word ? `السالفة: ${game.word}` : "عيونكم على التلفزيون 📺"}
    />
  );
}

/* ———————————— ولا كلمة ———————————— */

export function TabooPlayer({
  game,
  room,
  card,
  myId,
  myTeam,
  send,
}: {
  game: import("@/lib/room").TabooState;
  room: RoomState;
  card: Extract<
    import("@/lib/room").PrivateData,
    { kind: "taboo-card" }
  > | null;
  myId: string;
  myTeam: TeamId;
  send: Send;
}) {
  const t = (id: TeamId) => room.teams.find((x) => x.id === id)!;
  const isDescriber = game.describerId === myId;
  const isWatcher = myTeam !== game.team;
  const [tapped, setTapped] = useState<string | null>(null);

  const scores = (
    <div className="grid grid-cols-2 gap-3">
      {(["a", "b"] as TeamId[]).map((id) => (
        <div
          key={id}
          className={`flex flex-col items-center rounded-[18px] p-2.5 ${id === "a" ? "bg-saffron" : "bg-mint"} ${game.team === id ? "ring-[3px] ring-coffee" : ""}`}
        >
          <span className="text-sm">
            {t(id).emoji} {t(id).name}
          </span>
          <span className="font-display text-3xl">{ar(game.scores[id])}</span>
        </div>
      ))}
    </div>
  );

  if (game.phase === "ready") {
    return (
      <>
        <Center
          mood="happy"
          title={
            isDescriber
              ? "دورك توصّف! 🗣️"
              : isWatcher
                ? "راقبوهم 👀"
                : "جهّزوا عقولكم 🧠"
          }
          body={
            isDescriber
              ? "لا تقول الكلمة ولا الكلمات الممنوعة."
              : `الدور على ${t(game.team).emoji} ${t(game.team).name}`
          }
        />
        {isDescriber && (
          <button
            type="button"
            onClick={() => send({ type: "start-turn", from: myId })}
            className="h-16 rounded-[18px] bg-shemagh font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
          >
            ابدأ ⏱️
          </button>
        )}
        {scores}
      </>
    );
  }

  if (game.phase === "play" && card && (isDescriber || isWatcher)) {
    const act = (result: "correct" | "skip" | "foul") => {
      if (tapped === card.cardId) return;
      setTapped(card.cardId);
      navigator.vibrate?.(30);
      send({ type: "taboo", from: myId, cardId: card.cardId, result });
    };
    return (
      <>
        <div
          className={`flex flex-1 flex-col items-center justify-center gap-4 rounded-[30px] p-5 text-center ${isDescriber ? "bg-white" : "bg-rose"}`}
        >
          {!isDescriber && (
            <span className="text-sm font-medium">
              راقب {t(game.team).name}: لو قال وحدة من الممنوعة اضغط 🚫
            </span>
          )}
          <span className="font-display text-6xl">{card.word}</span>
          <div className="flex flex-col gap-1.5">
            {card.taboo.map((w) => (
              <span
                key={w}
                className="rounded-xl bg-coffee/10 px-4 py-1 text-xl line-through"
              >
                {w}
              </span>
            ))}
          </div>
        </div>
        {isDescriber ? (
          <div
            className={`grid gap-3 ${(game.maxSkips ?? 3) > 0 ? "grid-cols-2" : "grid-cols-1"}`}
          >
            {(game.maxSkips ?? 3) > 0 && (
              <button
                type="button"
                disabled={game.turnSkips >= (game.maxSkips ?? 3)}
                onClick={() => act("skip")}
                className="h-16 rounded-2xl bg-white font-display text-2xl disabled:opacity-40"
              >
                ⏭️ تخطّ
                {(game.maxSkips ?? 3) < 99 &&
                  ` (${ar((game.maxSkips ?? 3) - game.turnSkips)})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => act("correct")}
              className="h-16 rounded-2xl bg-cardamom font-display text-3xl text-white"
            >
              ✅ صح
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => act("foul")}
            className="h-16 rounded-2xl bg-shemagh font-display text-3xl text-white"
          >
            🚫 قال كلمة ممنوعة!
          </button>
        )}
      </>
    );
  }

  if (game.phase === "play") {
    return (
      <>
        <Center
          mood="think"
          title="خمّنوا! 🗣️"
          body="اسمعوا الموصّف وقولوا الكلمة بصوت عالي."
        />
        {scores}
      </>
    );
  }

  return (
    <>
      <Center
        mood="wow"
        title={`${t(game.team).emoji} ${t(game.team).name} ${game.turnCorrect - game.turnFouls >= 0 ? "+" : "−"}${ar(Math.abs(game.turnCorrect - game.turnFouls))}`}
        body="عيونكم على التلفزيون 📺"
      />
      {scores}
    </>
  );
}

/* ———————————— توب ١٠ ———————————— */

export function Top10Player({
  game,
  myId,
  myTeam,
  send,
}: {
  game: Top10State;
  myId: string;
  myTeam: TeamId;
  send: Send;
}) {
  const side = (id: string) => game.sides.find((x) => x.id === id);
  const sideLabel = (id: string) => {
    const x = side(id);
    return x ? `${x.emoji} ${x.name}` : "";
  };
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const mine = game.teams ? myTeam : myId;
  const myTurn = game.phase === "guess" && game.turn === mine;
  const myStrikes = game.teams ? game.strikes : (game.strikesBy?.[myId] ?? 0);
  const iAmOut = !game.teams && myStrikes >= game.maxStrikes;
  const found = game.slots.filter((s) => s && s.side !== "none").length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sent) return;
    setSent(true);
    navigator.vibrate?.(30);
    send({ type: "top10", from: myId, listId: game.listId, text: text.trim() });
  };

  const last = game.last;
  const lastLine = !last
    ? null
    : last.timeout
      ? `⏰ خلص وقت ${sideLabel(last.side)}`
      : last.slot >= 0
        ? `✅ «${last.text}» صح!`
        : last.dup
          ? `🔁 «${last.text}» انقالت قبل، جرّب غيرها`
          : `❌ «${last.text}» مو بالقائمة`;
  const strikes = (
    <span className="text-2xl" aria-label={`الأخطاء ${ar(game.strikes)} من ${ar(game.maxStrikes)}`}>
      {Array.from({ length: game.maxStrikes }, (_, i) => (
        <span key={i} className={i < myStrikes ? "" : "opacity-20 grayscale"}>
          ❌
        </span>
      ))}
    </span>
  );
  const board = game.teams
    ? game.sides
    : [...game.sides].sort((a, b) => (game.scores[b.id] ?? 0) - (game.scores[a.id] ?? 0));
  const shownBoard = game.teams ? board : board.slice(0, 4);
  const meRank = board.findIndex((x) => x.id === myId);

  return (
    <>
      <div className="flex flex-col gap-1 rounded-[22px] bg-white px-4 py-3 text-center">
        <span className="text-sm">
          جولة {ar(game.round + 1)} من {ar(game.totalRounds)} – انكشف {ar(found)} من {ar(game.slots.length)}
        </span>
        <span className="font-display text-2xl leading-snug">{game.title}</span>
      </div>

      {game.phase === "guess" && myTurn ? (
        <form onSubmit={submit} className="flex flex-1 flex-col justify-center gap-3">
          <p className="text-center font-display text-3xl">
            {game.teams ? "دوركم!" : "دورك!"} ⏱️ {ar(game.secsLeft)}
          </p>
          <p className="text-center">{strikes}</p>
          {lastLine && <p className="text-center text-lg">{lastLine}</p>}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={40}
            disabled={sent}
            autoFocus
            placeholder="اكتب جوابك…"
            className="h-16 rounded-2xl bg-white px-4 text-center text-2xl outline-none focus:ring-[3px] focus:ring-coffee disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!text.trim() || sent}
            className="h-16 rounded-[18px] bg-shemagh font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
          >
            {sent ? "انرسل… عيونك على الشاشة" : "أرسل ✍️"}
          </button>
          <span className="text-center text-sm">
            {game.teams
              ? `أول جواب يوصل من فريقك هو اللي ينحسب. كمّلوا لين تغلطون ${ar(game.maxStrikes)} مرات`
              : `جواب واحد وبعدها الدور للي بعدك. ${ar(game.maxStrikes)} غلطات وتطلع من الجولة`}
          </span>
        </form>
      ) : (
        <Center
          mood={game.phase === "roundEnd" ? "wow" : "think"}
          title={game.phase === "roundEnd" ? "خلصت الجولة 👀" : iAmOut ? "طلعت من هالجولة 👋" : `الدور على ${sideLabel(game.turn)}`}
          body={
            iAmOut && game.phase === "guess"
              ? `غلطت ${ar(game.maxStrikes)} مرات. ترجع تلعب الجولة الجاية`
              : game.phase === "roundEnd"
                ? "القائمة كاملة على التلفزيون 📺"
                : (lastLine ?? "فكّر بجوابك للدور الجاي 🧠")
          }
        />
      )}

      <div className={`grid gap-2 ${game.teams ? "grid-cols-2" : "grid-cols-2"}`}>
        {shownBoard.map((x, i) => (
          <div
            key={x.id}
            className={`flex flex-col items-center rounded-[18px] p-2.5 ${game.teams ? (x.id === "a" ? "bg-saffron" : "bg-mint") : x.id === myId ? "bg-saffron" : "bg-white"} ${game.turn === x.id && game.phase === "guess" ? "ring-[3px] ring-coffee" : ""}`}
          >
            <span className="max-w-full truncate text-sm">
              {game.teams ? "" : `${ar(i + 1)}. `}
              {x.emoji} {x.name}
            </span>
            <span className="font-display text-3xl">{ar(game.scores[x.id] ?? 0)}</span>
          </div>
        ))}
      </div>
      {!game.teams && meRank >= 4 && (
        <p className="text-center text-sm">
          ترتيبك {ar(meRank + 1)} من {ar(board.length)} – {ar(game.scores[myId] ?? 0)} نقطة
        </p>
      )}
    </>
  );
}

function SoloResults({ room, myId }: { room: RoomState; myId: string | null }) {
  const r = room.results!;
  const rank = r.players.findIndex((p) => p.id === myId);
  const me = rank >= 0 ? r.players[rank] : null;
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const lines = r.players
      .slice(0, 3)
      .map(
        (p, i) =>
          `${["🥇", "🥈", "🥉"][i]} ${p.emoji} ${p.name}${r.kind === "mafia" ? "" : ` ${ar(p.score)}`}`,
      );
    const text = `قعدة ${GAME_TITLES[r.kind]}\n${r.headline ? `${r.headline}\n` : ""}${lines.join("\n")}\n${window.location.origin}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      /* ألغى المشاركة */
    }
  };
  const won = rank === 0 && (me?.score ?? 0) > 0;
  return (
    <>
      <Center
        mood={won ? "wow" : "happy"}
        title={
          r.headline ??
          (won
            ? "أنت الأول! 🏆"
            : me && me.score > 0
              ? `مركزك ${ar(rank + 1)} من ${ar(r.players.length)}`
              : "انتهت اللعبة")
        }
        body={
          me && r.kind !== "mafia"
            ? r.kind === "whois"
              ? `ألقابك: ${ar(me.score)}`
              : `نقاطك: ${ar(me.score)}`
            : undefined
        }
      />
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={share}
          className="h-14 rounded-2xl bg-white font-display text-2xl"
        >
          {copied ? "انتسخت ✅" : "📤 شارك النتيجة"}
        </button>
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-14 items-center justify-center rounded-2xl bg-saffron font-display text-2xl"
        >
          ☕ قهووا دلّول
        </a>
        <a
          href="/feedback"
          target="_blank"
          className="flex h-12 items-center justify-center rounded-2xl bg-sand text-lg font-bold"
        >
          💬 قول رأيك بقعدة
        </a>
      </div>
    </>
  );
}

/* ———————————— تلميحة ———————————— */

export function CodenamesPlayer({
  game,
  room,
  keyColors,
  myId,
  myTeam,
  send,
}: {
  game: CodenamesState;
  room: RoomState;
  keyColors: CnColor[] | null;
  myId: string;
  myTeam: TeamId;
  send: Send;
}) {
  const t = (id: TeamId) => room.teams.find((x) => x.id === id)!;
  const amSpy = game.spymasters[myTeam] === myId;
  const myTurn = game.turn === myTeam;
  const canPick = game.phase === "guess" && myTurn && !amSpy;
  const [word, setWord] = useState("");
  const clueHit = clueHitsBoard(word, game.words, game.revealed);
  const [count, setCount] = useState(1);
  const [sel, setSel] = useState<number | null>(null);
  const colors = game.key ?? (amSpy ? keyColors : null);
  const selected =
    sel !== null && game.revealed[sel] === null && canPick ? sel : null;

  const tint: Record<CnColor, string> = {
    a: "bg-saffron/45 ring-2 ring-saffron",
    b: "bg-mint ring-2 ring-cardamom/50",
    n: "bg-white",
    x: "bg-coffee/80 text-paper",
  };

  return (
    <>
      <div
        className={`rounded-[20px] px-4 py-2.5 text-center font-display text-2xl ${amSpy ? "bg-coffee text-paper" : myTeam === "a" ? "bg-saffron" : "bg-mint"}`}
      >
        {amSpy
          ? "🕵️ أنت الجاسوس: تشوف الألوان"
          : `🔍 أنت تخمّن مع ${t(myTeam).name}`}
      </div>

      {game.phase === "over" ? (
        <p className="text-center font-display text-3xl">
          {game.winner === myTeam ? "فزتوا! 🏆" : "خسرتوا 😅"}{" "}
          {game.reason === "assassin" ? "(القاتل 💀)" : ""}
        </p>
      ) : game.phase === "clue" ? (
        amSpy && myTurn ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!word.trim() || clueHit) return;
              navigator.vibrate?.(30);
              send({ type: "cn-clue", from: myId, word: word.trim(), count });
            }}
          >
            <span className="text-center font-medium">
              دورك! اكتب كلمة وحدة تلمّح لكلمات فريقك
            </span>
            <input
              value={word}
              onChange={(e) => setWord(e.target.value.replace(/\s+/g, ""))}
              maxLength={20}
              placeholder="التلميح…"
              className="h-14 rounded-2xl bg-white px-4 text-center text-2xl outline-none focus:ring-[3px] focus:ring-coffee"
            />
            {clueHit && (
              <span className="text-center font-medium text-shemagh">
                «{clueHit}» كلمة باللوحة 🙅 اختر تلميح ثاني
              </span>
            )}
            <div className="flex items-center justify-between gap-1">
              {[1, 2, 3, 4, 5, 0].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={`h-12 flex-1 rounded-xl font-display text-2xl ${count === n ? "bg-coffee text-paper" : "bg-white"}`}
                >
                  {n === 0 ? "∞" : ar(n)}
                </button>
              ))}
            </div>
            <button
              type="submit"
              disabled={!word.trim() || !!clueHit}
              className="h-14 rounded-[18px] bg-shemagh font-display text-2xl text-white disabled:opacity-50"
            >
              أرسل التلميح 📣
            </button>
          </form>
        ) : (
          <p className="text-center text-lg">
            ⏳ جاسوس {t(game.turn).name} يفكّر بتلميح…
          </p>
        )
      ) : (
        <div className="flex flex-col items-center gap-1 text-center">
          {game.clue && (
            <span className="rounded-[16px] bg-coffee px-4 py-1.5 font-display text-3xl text-paper">
              {game.clue.word} –{" "}
              {game.clue.count === 0 ? "∞" : ar(game.clue.count)}
            </span>
          )}
          <span className="text-sm">
            {canPick
              ? "اضغط كلمة، وبعدين أكّد ✅"
              : myTurn
                ? "فريقك يختار…"
                : `الدور على ${t(game.turn).name}`}
          </span>
        </div>
      )}

      <div className="grid grid-cols-5 gap-1.5">
        {game.words.map((w, i) => {
          const r = game.revealed[i];
          const c = colors?.[i];
          const base = r ? CN_STYLE[r] : c ? tint[c] : "bg-white";
          return (
            <button
              key={i}
              type="button"
              disabled={!canPick || r !== null}
              onClick={() => setSel(i)}
              className={`grid min-h-[58px] place-items-center rounded-xl px-0.5 text-center text-[13px] font-bold leading-tight ${base} ${r ? "opacity-60 line-through" : ""} ${selected === i ? "scale-105 ring-[3px] ring-shemagh" : ""}`}
            >
              {r === "x" || (!r && c === "x") ? "💀" : ""}
              {w}
            </button>
          );
        })}
      </div>

      {canPick && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={selected === null}
            onClick={() => {
              if (selected === null) return;
              navigator.vibrate?.(30);
              send({ type: "cn-pick", from: myId, index: selected });
              setSel(null);
            }}
            className="h-14 rounded-[18px] bg-shemagh font-display text-xl text-white disabled:opacity-40"
          >
            {selected !== null ? `✅ «${game.words[selected]}»` : "اختر كلمة"}
          </button>
          <button
            type="button"
            onClick={() => send({ type: "cn-pass", from: myId })}
            className="h-14 rounded-[18px] bg-white font-display text-xl"
          >
            ✋ نوقف هنا
          </button>
        </div>
      )}
    </>
  );
}

/* ———————————— وصّلها ———————————— */

export function HivePlayer({
  game,
  room,
  myId,
  myTeam,
  isPresenter,
  presenter,
  send,
}: {
  game: HiveState;
  room: RoomState;
  myId: string;
  myTeam: TeamId;
  isPresenter: boolean;
  presenter: PresenterInfo | null;
  send: Send;
}) {
  const t = (id: TeamId) => room.teams.find((x) => x.id === id)!;
  const [buzzedSeq, setBuzzedSeq] = useState(-1);
  const count = (id: TeamId) => game.owner.filter((o) => o === id).length;
  const myTeamTried = game.tried.includes(myTeam);
  const letter = game.cell !== null ? game.letters[game.cell] : "";

  const scores = (
    <div className="grid grid-cols-2 gap-3">
      {(["a", "b"] as TeamId[]).map((id) => (
        <div
          key={id}
          className={`flex flex-col items-center rounded-[18px] p-2.5 ${id === "a" ? "bg-saffron" : "bg-mint"}`}
        >
          <span className="text-sm">
            {t(id).emoji} {t(id).name} {id === "a" ? "↔" : "↕"}
          </span>
          <span className="font-display text-3xl">{ar(count(id))} 🐝</span>
        </div>
      ))}
    </div>
  );

  const presenterBox =
    isPresenter &&
    presenter?.answer &&
    (game.phase === "question" || game.phase === "buzzed") ? (
      <div className="flex flex-col gap-2 rounded-[22px] bg-shemagh p-4 text-white">
        <span className="text-sm">🎤 للمقدّم بس</span>
        <span className="font-display text-2xl">
          الجواب: {presenter.answer}
        </span>
        {game.phase === "buzzed" && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                send({
                  type: "judge",
                  from: myId,
                  winner: game.buzz?.team ?? "none",
                })
              }
              className="h-12 rounded-xl bg-cardamom font-display text-xl"
            >
              ✅ صح
            </button>
            <button
              type="button"
              onClick={() =>
                send({ type: "judge", from: myId, winner: "none" })
              }
              className="h-12 rounded-xl bg-coffee font-display text-xl"
            >
              ❌ غلط
            </button>
          </div>
        )}
      </div>
    ) : null;

  if (game.phase === "question") {
    const can = !myTeamTried && buzzedSeq !== game.seq;
    return (
      <>
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="rounded-full bg-coffee px-4 py-1 font-display text-xl text-paper">
            حرف «{letter}»
          </span>
          <span className="font-display text-2xl leading-snug">
            {game.question}
          </span>
        </div>
        {presenterBox}
        {isPresenter ? (
          <p className="rounded-2xl bg-sand px-4 py-3 text-center text-lg">
            🎤 أنت المقدّم: تنتظر أحد يضغط الجرس، وبعدها تحكم
          </p>
        ) : (
          <button
            type="button"
            disabled={!can}
            onClick={() => {
              setBuzzedSeq(game.seq);
              navigator.vibrate?.(60);
              sfx.buzz();
              send({ type: "buzz", from: myId, seq: game.seq });
            }}
            className={`pop-in grid flex-1 place-items-center rounded-full font-display text-6xl ${
              myTeamTried
                ? "bg-sand text-4xl text-coffee/60"
                : "bg-shemagh text-white shadow-[0_10px_0_var(--color-shemagh-dark)] active:translate-y-1 active:shadow-[0_5px_0_var(--color-shemagh-dark)] disabled:opacity-40"
            }`}
          >
            {myTeamTried
              ? "فريقك جرّب 😅"
              : buzzedSeq === game.seq
                ? "ضغطت! ⏳"
                : "🔔 جرس"}
          </button>
        )}
        {scores}
      </>
    );
  }

  if (game.phase === "buzzed" && game.buzz) {
    const me = game.buzz.id === myId;
    return (
      <>
        <Center
          mood={me ? "wow" : "think"}
          title={me ? "أنت أول! جاوب بصوت عالي 🗣️" : `🔔 ${game.buzz.name}`}
          body={
            me ? `السؤال: ${game.question}` : `من ${t(game.buzz.team).name}`
          }
        />
        {typeof game.timeLeft === "number" && (
          <span
            className={`self-center rounded-full px-5 py-1.5 font-display text-3xl ${game.timeLeft <= 3 ? "bg-shemagh text-white" : "bg-sand"}`}
          >
            ⏱️ {ar(game.timeLeft)}
          </span>
        )}
        {presenterBox}
        {scores}
      </>
    );
  }

  if (game.phase === "reveal") {
    return (
      <>
        <Center
          mood="happy"
          title={`الجواب: ${game.answer ?? ""}`}
          body="عيونكم على الشاشة 📺"
        />
        {scores}
      </>
    );
  }

  if (game.phase === "over" && game.winner) {
    return (
      <>
        <Center
          mood={game.winner === myTeam ? "wow" : "sad"}
          title={game.winner === myTeam ? "وصّلتوها! 🏆" : "وصّلوها قبلكم 😅"}
        />
        {scores}
      </>
    );
  }

  return (
    <>
      <Center
        mood="happy"
        title={
          game.turn === myTeam
            ? "دوركم تختارون حرف! 👆"
            : `الدور على ${t(game.turn).name}`
        }
        body="الاختيار من الشاشة. جهّزوا أصابعكم للجرس 🔔"
      />
      {scores}
    </>
  );
}

/* ———————————— المافيا ———————————— */

const MAFIA_ROLES: Record<
  MafiaRole,
  { name: string; emoji: string; bg: string; goal: string }
> = {
  mafia: {
    name: "مافيا",
    emoji: "🔪",
    bg: "bg-shemagh text-white",
    goal: "كل ليلة اختاروا واحد تطلّعونه، وبالنهار مثّلوا إنكم أبرياء.",
  },
  doctor: {
    name: "الطبيب",
    emoji: "🩺",
    bg: "bg-mint",
    goal: "كل ليلة اختر واحد تحميه من المافيا (تقدر تحمي نفسك).",
  },
  detective: {
    name: "المحقق",
    emoji: "🔎",
    bg: "bg-saffron",
    goal: "كل ليلة حقق مع واحد، ونقولك إذا هو مافيا أو لا.",
  },
  citizen: {
    name: "مواطن",
    emoji: "🙂",
    bg: "bg-white",
    goal: "ركّز بالنقاش وصوّت صح، وطلّعوا المافيا قبل لا تطلّعكم.",
  },
};

export function MafiaPlayer({
  game,
  card,
  myId,
  send,
}: {
  game: MafiaState;
  card: Extract<
    import("@/lib/room").PrivateData,
    { kind: "mafia-role" }
  > | null;
  myId: string;
  send: Send;
}) {
  const [done, setDone] = useState<string | null>(null);
  const alive = game.alive.includes(myId);
  const role = card?.role ?? null;
  const info = role ? MAFIA_ROLES[role] : null;
  const others = game.players.filter((p) => game.alive.includes(p.id));
  const stepKey = `${game.phase}-${game.round}`;
  const acted = done === stepKey;
  // الدور ينفتح بخطوة وحدة بس، ويتسكّر لحاله أول ما تتغير المرحلة
  const [peekIn, setPeekIn] = useState<string | null>(null);
  const peek = peekIn === stepKey;
  const [sawRole, setSawRole] = useState(false);
  const setPeek = (v: boolean) => {
    setPeekIn(v ? stepKey : null);
    if (v) setSawRole(true);
  };
  // بمرحلة توزيع الأدوار تنفتح بضغطة؛ بعدها بس وأنت ضاغط مطوّل
  const hold = game.phase !== "roles";

  const roleCard = info && (
    <button
      type="button"
      {...(hold
        ? {
            onPointerDown: () => setPeek(true),
            onPointerUp: () => setPeek(false),
            onPointerLeave: () => setPeek(false),
            onPointerCancel: () => setPeek(false),
            onContextMenu: (e: ReactMouseEvent) => e.preventDefault(),
          }
        : { onClick: () => setPeek(!peek) })}
      className={`flex select-none flex-col items-center gap-1 rounded-[24px] px-4 py-4 text-center ${peek ? "bg-white" : "bg-coffee text-paper"}`}
    >
      {peek ? (
        <>
          <span className="font-display text-4xl">
            {info.emoji} {info.name}
          </span>
          <span className="text-sm leading-relaxed">{info.goal}</span>
          {card!.mates.length > 0 && (
            <span className="text-sm font-bold">
              معك بالمافيا: {card!.mates.join("، ")}
            </span>
          )}
          {card!.checks.length > 0 && (
            <span className="text-sm font-bold">
              {card!.checks
                .map((c) => `${c.name}: ${c.isMafia ? "🔪 مافيا!" : "✅ بريء"}`)
                .join(" – ")}
            </span>
          )}
          <span className="text-xs opacity-70">{hold ? "شيل إصبعك عشان تخبّيه" : "اضغط عشان تخبّيه"}</span>
        </>
      ) : (
        <span className="font-display text-2xl">{hold ? "🤫 اضغط مطوّل تشوف دورك" : "🤫 اضغط عشان تشوف دورك"}</span>
      )}
    </button>
  );

  if (!card) return <Center mood="think" title="نوزّع الأدوار…" />;

  if (game.phase === "over") {
    const iWon = game.winner === "mafia" ? role === "mafia" : role !== "mafia";
    return (
      <Center
        mood={iWon ? "wow" : "sad"}
        title={iWon ? "فزت! 🏆" : "خسرت 😅"}
        body={
          game.winner === "mafia"
            ? "المافيا سيطرت على البلد 🔪"
            : "البلد نظفت من المافيا 🎉"
        }
      />
    );
  }

  if (!alive) {
    return (
      <>
        <Center
          mood="sad"
          title="طلعت من اللعبة 👻"
          body="تقدر تتفرج، بس لا تتكلم عن دورك 🤐"
        />
        {roleCard}
      </>
    );
  }

  if (game.phase === "roles") {
    return (
      <>
        <Center
          mood="think"
          title="شوف دورك بسرية 🤫"
          body="لا تخلي أحد يشوف جوالك."
        />
        {roleCard}
        <button
          type="button"
          disabled={game.readyIds.includes(myId) || !sawRole}
          onClick={() => {
            setPeek(false);
            send({ type: "ready", from: myId });
          }}
          className="h-14 rounded-[18px] bg-shemagh font-display text-2xl text-white disabled:opacity-50"
        >
          {game.readyIds.includes(myId)
            ? "تمام ✅ ننتظر الباقين"
            : sawRole
              ? "✅ شفت دوري"
              : "افتح دورك أول 👆"}
        </button>
      </>
    );
  }

  if (game.phase === "night") {
    const targets =
      role === "mafia"
        ? others.filter(
            (p) =>
              !card.mates.includes(`${p.emoji} ${p.name}`) && p.id !== myId,
          )
        : role === "detective"
          ? others.filter((p) => p.id !== myId)
          : role === "doctor"
            ? others
            : // المواطن يختار بعد (ما له أثر) عشان الكل يضغط بنفس الوقت وما ينعرف مين له دور
              others.filter((p) => p.id !== myId);
    const verb =
      role === "mafia"
        ? "مين تطلّعون الليلة؟ 🔪"
        : role === "doctor"
          ? "مين تحمي الليلة؟ 🩺"
          : role === "detective"
            ? "مين تحقق معه؟ 🔎"
            : "مين تشك فيه؟ 🤔";
    if (acted) {
      return (
        <>
          <Center
            mood="think"
            title={acted ? "تم ✅" : "نايم 😴"}
            body={
              acted ? "ننتظر الباقين… غمّض عيونك" : "غمّض عيونك لين يطلع الصبح"
            }
          />
          {roleCard}
        </>
      );
    }
    return (
      <>
        <p className="text-center font-display text-3xl">{verb}</p>
        <div className="grid grid-cols-2 gap-2">
          {targets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setDone(stepKey);
                navigator.vibrate?.(30);
                if (role === "citizen") return;
                send({
                  type: "mafia-night",
                  from: myId,
                  target: p.id,
                  round: game.round,
                });
              }}
              className="h-16 rounded-2xl bg-white text-xl font-bold"
            >
              {p.emoji} {p.name}
              {p.id === myId ? " (أنا)" : ""}
            </button>
          ))}
        </div>
        {roleCard}
      </>
    );
  }

  if (game.phase === "vote") {
    if (acted || game.votedIds.includes(myId)) {
      return (
        <>
          <Center mood="think" title="صوّتت ✅" body="ننتظر الباقين…" />
          {roleCard}
        </>
      );
    }
    return (
      <>
        <p className="text-center font-display text-3xl">مين تطلّع؟ 🗳️</p>
        <div className="grid grid-cols-2 gap-2">
          {others
            .filter((p) => p.id !== myId)
            .map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setDone(stepKey);
                  navigator.vibrate?.(30);
                  send({ type: "vote", from: myId, target: p.id });
                }}
                className="h-16 rounded-2xl bg-white text-xl font-bold"
              >
                {p.emoji} {p.name}
              </button>
            ))}
          <button
            type="button"
            onClick={() => {
              setDone(stepKey);
              send({ type: "vote", from: myId, target: "skip" });
            }}
            className="col-span-2 h-14 rounded-2xl bg-sand text-lg font-bold"
          >
            ⏭️ ما أبي أطلّع أحد
          </button>
        </div>
        {roleCard}
      </>
    );
  }

  if (game.phase === "day") {
    return (
      <>
        <Center
          mood="happy"
          title="☀️ وقت النقاش"
          body={
            game.news?.killed
              ? `انقتل ${game.players.find((p) => p.id === game.news!.killed)?.name ?? ""} بالليل 😱`
              : "ما انقتل أحد الليلة"
          }
        />
        {roleCard}
      </>
    );
  }

  // verdict
  const out = game.eliminated
    ? game.players.find((p) => p.id === game.eliminated!.id)
    : null;
  return (
    <>
      <Center
        mood="wow"
        title={out ? `طلع ${out.emoji} ${out.name}` : "ما طلع أحد 🤷"}
        body={
          game.eliminated?.role
            ? `وكان ${MAFIA_ROLES[game.eliminated.role].emoji} ${MAFIA_ROLES[game.eliminated.role].name}`
            : game.eliminated
              ? "ودوره يبقى سر 🤫"
              : undefined
        }
      />
      {roleCard}
    </>
  );
}

/** المقدّم في لعبة ما تحتاج مقدّم: ما يلعب، يتابع من الشاشة */
export function PresenterWatch() {
  return (
    <>
      <div className="-rotate-1 rounded-[22px] bg-shemagh px-4 py-3 text-center font-medium text-white">
        🎤 أنت المقدّم
      </div>
      <Center
        mood="happy"
        title="هاللعبة ما تحتاج مقدّم"
        body="تابع معهم من التلفزيون 📺 وارجع تدير في لوحة التحدي ووصّلها وكمّل المثل."
      />
    </>
  );
}

/* ———————————— السهرة ———————————— */

/** نهاية السهرة على الجوال: مركزك ونقاطك وألقابك */
export function NightPlayer({ night, myId }: { night: NonNullable<RoomState["night"]>; myId: string | null }) {
  const i = night.ranking.findIndex((p) => p.id === myId || p.key === myId);
  const me = i >= 0 ? night.ranking[i] : null;
  const place = me ? night.ranking.findIndex((p) => p.points === me.points) : -1;
  const mine = me ? night.titles.filter((t) => t.key === me.key) : [];
  const champ = night.ranking[0];
  return (
    <>
      <Center
        mood={place === 0 ? "wow" : "happy"}
        title={!me ? "🌙 خلصت السهرة" : place === 0 ? "أنت بطل السهرة! 👑" : `مركزك ${ar(place + 1)} بالسهرة`}
        body={me ? `نقاطك ${ar(me.points)} من ${night.games === 1 ? "لعبة وحدة" : `${ar(night.games)} ألعاب`}` : champ ? `البطل: ${champ.emoji} ${champ.name}` : undefined}
      />
      {mine.length > 0 && (
        <div className="flex flex-col gap-2">
          {mine.map((t) => (
            <div key={t.title} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3">
              <span className="text-4xl">{t.emoji}</span>
              <span className="flex flex-col">
                <b className="font-display text-2xl">{t.title}</b>
                <span className="text-[15px] opacity-70">{t.why}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      <p className="text-center text-lg opacity-80">عيونكم على التلفزيون 👀</p>
    </>
  );
}
