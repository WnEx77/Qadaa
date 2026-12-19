"use client";

import { useState } from "react";
import Dallool from "@/components/Dallool";
import { SUPPORT_URL } from "@/lib/games";
import {
  type BoardState,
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

function Center({ mood, title, body }: { mood: "happy" | "wow" | "think" | "sad"; title: string; body?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <Dallool mood={mood} className="h-[210px] w-[178px]" />
      <p className="font-display text-4xl">{title}</p>
      {body && <p className="text-lg">{body}</p>}
    </div>
  );
}

export function PickingView() {
  return <Center mood="think" title="نختار اللعبة… 🎲" body="عيونكم على التلفزيون." />;
}

export function FastestPlayer({ game, myId, send }: { game: FastestState; myId: string; send: Send }) {
  const [picked, setPicked] = useState<{ q: string; option: number } | null>(null);
  const myPick = picked?.q === game.questionId ? picked.option : null;
  const answered = myPick !== null || game.answeredIds.includes(myId);
  const myTotal = game.scores[myId] ?? 0;

  if (game.phase === "reveal") {
    const got = game.roundPoints[myId];
    const correct = myPick !== null && myPick === game.correctIndex;
    return (
      <>
        <Center
          mood={correct ? "wow" : "sad"}
          title={correct ? `صح عليك! +${ar(got ?? 0)} 🔥` : myPick === null ? "ما لحقت 😅" : "قريبة… بس لا 😅"}
          body={game.correctIndex !== null ? `الجواب: ${OPTION_STYLES[game.correctIndex].mark} ${game.options[game.correctIndex]}` : undefined}
        />
        <MyScore score={myTotal} />
      </>
    );
  }

  if (answered) {
    return (
      <>
        <Center mood="think" title="تم! ✅" body="ننتظر الباقين… عيونك على التلفزيون." />
        <MyScore score={myTotal} />
      </>
    );
  }

  return (
    <>
      <p className="text-center font-medium">
        سؤال {ar(game.index + 1)} من {ar(game.total)} · السؤال على التلفزيون 👀
      </p>
      <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-3">
        {game.options.map((o, i) => {
          const st = OPTION_STYLES[i];
          return (
            <button
              key={o}
              type="button"
              onClick={() => {
                setPicked({ q: game.questionId, option: i });
                navigator.vibrate?.(30);
                send({ type: "answer", from: myId, questionId: game.questionId, option: i });
              }}
              className={`flex flex-col items-center justify-center gap-2 rounded-[26px] p-3 ${st.cls} ${st.tilt} active:scale-95`}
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
}: {
  game: BoardState;
  room: RoomState;
  isPresenter: boolean;
  presenter: PresenterInfo | null;
  myId: string;
  send: Send;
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
        <div className="-rotate-1 rounded-[18px] bg-shemagh px-4 py-2 text-center font-medium text-white">🎤 أنت المقدّم</div>
        <div className="flex flex-col gap-3 rounded-[26px] bg-white p-5">
          <span className="text-sm">
            {game.categories[game.current.cat].emoji} {game.categories[game.current.cat].name} · {ar(game.current.value)}
            {game.current.doubled ? " · ✖️٢" : ""}
          </span>
          <p className="font-display text-2xl leading-snug">{presenter?.question ?? game.current.question}</p>
          <p className="rounded-2xl bg-cardamom px-4 py-2 font-display text-2xl text-white">✅ {presenter?.answer ?? "…"}</p>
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
            <button type="button" onClick={() => send({ type: "reveal", from: myId })} className="h-12 rounded-2xl underline">
              👀 اكشف الجواب على الشاشة
            </button>
          )}
        </div>
      </>
    );
  }

  const title =
    game.phase === "pick"
      ? `دور ${name(game.turn)} يختارون`
      : game.phase === "question"
        ? `${name(game.turn)} يجاوبون`
        : game.lastResult?.winner && game.lastResult.winner !== "none"
          ? `${name(game.lastResult.winner)} +${ar(game.lastResult.points)} 🔥`
          : "محد جابها 😅";

  return (
    <>
      {isPresenter && <div className="rounded-[18px] bg-shemagh px-4 py-2 text-center font-medium text-white">🎤 أنت المقدّم: الأسئلة تطلع هنا</div>}
      <Center mood={game.phase === "reveal" ? "wow" : "think"} title={title} body="عيونكم على التلفزيون 📺" />
      {scores}
    </>
  );
}

export function ResultsPlayer({ room, myTeam }: { room: RoomState; myTeam: TeamId }) {
  const r = room.results!;
  const tie = r.teamScores.a === r.teamScores.b;
  const winner: TeamId = r.teamScores.a > r.teamScores.b ? "a" : "b";
  const won = !tie && winner === myTeam;
  const t = (id: TeamId) => room.teams.find((x) => x.id === id)!;
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const text = `قعدة ${GAME_TITLES[r.kind]}\n${t("a").emoji} ${t("a").name} ${ar(r.teamScores.a)} · ${t("b").emoji} ${t("b").name} ${ar(r.teamScores.b)}\n${window.location.origin}`;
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
        mood={won || tie ? "wow" : "sad"}
        title={tie ? "تعادل! 🤝" : won ? "فزتوا! 🏆" : "المرة الجاية لكم 💪"}
        body={`${t("a").emoji} ${ar(r.teamScores.a)} · ${t("b").emoji} ${ar(r.teamScores.b)}`}
      />
      <div className="flex flex-col gap-2">
        <button type="button" onClick={share} className="h-14 rounded-2xl bg-white font-display text-2xl">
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
  card: Extract<import("@/lib/room").PrivateData, { kind: "outsider-card" }> | null;
  myId: string;
  send: Send;
}) {
  const [shown, setShown] = useState(false);
  const [voted, setVoted] = useState<string | null>(null);
  const [guessed, setGuessed] = useState<string | null>(null);
  const inRound = game.players.some((p) => p.id === myId);
  const ready = game.readyIds.includes(myId);
  const others = game.players.filter((p) => p.id !== myId);
  void room;

  if (!inRound) return <Center mood="think" title="الجولة بدأت 👀" body="تابع من التلفزيون، وتلعب الجولة الجاية." />;

  if (game.phase === "cards") {
    return (
      <>
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          className={`flex flex-1 flex-col items-center justify-center gap-3 rounded-[30px] p-6 text-center ${shown ? (card?.insider ? "bg-mint" : "bg-shemagh text-white") : "bg-coffee text-paper"}`}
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
              <span className="text-lg">الفئة: {card.category}. حاول تعرف السالفة من أسئلتهم، ولا تنكشف 😏</span>
            </>
          ) : (
            <span className="font-display text-3xl">ننتظر البطاقة…</span>
          )}
        </button>
        <button
          type="button"
          disabled={ready || !card}
          onClick={() => send({ type: "ready", from: myId })}
          className="h-14 rounded-2xl bg-white font-display text-2xl disabled:opacity-50"
        >
          {ready ? "✅ جاهز" : "شفتها، جاهز 👍"}
        </button>
      </>
    );
  }

  if (game.phase === "ask") {
    const mine = game.ask?.from === myId ? "دورك تسأل! 🎤" : game.ask?.to === myId ? "انسألت! جاوب 😄" : "اسمعوا زين 👂";
    return (
      <>
        <Center mood="think" title={mine} body="عيونكم على التلفزيون." />
        <button type="button" onClick={() => setShown((v) => !v)} className="h-12 rounded-2xl bg-white">
          {shown ? (card?.insider ? `السالفة: ${card.word}` : "أنت برا السالفة 🕵️") : "👀 تذكّر بطاقتك"}
        </button>
      </>
    );
  }

  if (game.phase === "vote") {
    const done = voted !== null || game.votedIds.includes(myId);
    if (done) return <Center mood="think" title="صوّتت ✅" body="ننتظر الباقين…" />;
    return (
      <>
        <p className="font-display text-3xl">مين برا السالفة؟ 🗳️</p>
        <div className="flex flex-col gap-2">
          {others.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setVoted(p.id);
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

  if (game.phase === "guess" && game.outsiderId === myId && game.guessOptions) {
    if (guessed) return <Center mood="think" title={`خمّنت: ${guessed}`} body="النتيجة على التلفزيون 📺" />;
    return (
      <>
        <p className="font-display text-3xl">خمّن السالفة! 🤔</p>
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

  const iAmOutsider = game.outsiderId === myId;
  return (
    <Center
      mood={game.phase === "done" ? (iAmOutsider ? (game.caught && !game.guessCorrect ? "sad" : "wow") : game.caught && !game.guessCorrect ? "wow" : "sad") : "wow"}
      title={iAmOutsider ? "كنت برا السالفة 🕵️" : game.caught ? "كشفتوه! 🎉" : "فلت منكم! 😂"}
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
  card: Extract<import("@/lib/room").PrivateData, { kind: "taboo-card" }> | null;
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
          title={isDescriber ? "دورك توصّف! 🗣️" : isWatcher ? "راقبوهم 👀" : "جهّزوا عقولكم 🧠"}
          body={isDescriber ? "لا تقول الكلمة ولا الكلمات الممنوعة." : `الدور على ${t(game.team).emoji} ${t(game.team).name}`}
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
        <div className={`flex flex-1 flex-col items-center justify-center gap-4 rounded-[30px] p-5 text-center ${isDescriber ? "bg-white" : "bg-rose"}`}>
          {!isDescriber && <span className="text-sm font-medium">راقب {t(game.team).name}: لو قال وحدة من الممنوعة اضغط 🚫</span>}
          <span className="font-display text-6xl">{card.word}</span>
          <div className="flex flex-col gap-1.5">
            {card.taboo.map((w) => (
              <span key={w} className="rounded-xl bg-coffee/10 px-4 py-1 text-xl line-through decoration-shemagh decoration-2">
                {w}
              </span>
            ))}
          </div>
        </div>
        {isDescriber ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={game.turnSkips >= 3}
              onClick={() => act("skip")}
              className="h-16 rounded-2xl bg-white font-display text-2xl disabled:opacity-40"
            >
              ⏭️ تخطي ({ar(3 - game.turnSkips)})
            </button>
            <button type="button" onClick={() => act("correct")} className="h-16 rounded-2xl bg-cardamom font-display text-3xl text-white">
              ✅ صح
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => act("foul")} className="h-16 rounded-2xl bg-shemagh font-display text-3xl text-white">
            🚫 قال كلمة ممنوعة!
          </button>
        )}
      </>
    );
  }

  if (game.phase === "play") {
    return (
      <>
        <Center mood="think" title="خمّنوا! 🗣️" body="اسمعوا الموصّف وقولوا الكلمة بصوت عالي." />
        {scores}
      </>
    );
  }

  return (
    <>
      <Center
        mood="wow"
        title={`${t(game.team).emoji} ${t(game.team).name} +${ar(game.turnCorrect - game.turnFouls)}`}
        body="عيونكم على التلفزيون 📺"
      />
      {scores}
    </>
  );
}

/* ———————————— توب ١٠ ———————————— */

export function Top10Player({
  game,
  room,
  myId,
  myTeam,
  send,
}: {
  game: Top10State;
  room: RoomState;
  myId: string;
  myTeam: TeamId;
  send: Send;
}) {
  const t = (id: TeamId) => room.teams.find((x) => x.id === id)!;
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const myTurn = game.phase === "guess" && game.turn === myTeam;
  const found = game.slots.filter((s) => s && s.team !== "none").length;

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
      ? `⏰ خلص وقت ${t(last.team).name}`
      : last.slot >= 0
        ? `✅ «${last.text}» صح!`
        : last.dup
          ? `🔁 «${last.text}» انقالت قبل`
          : `❌ «${last.text}» مو بالقائمة`;

  return (
    <>
      <div className="flex flex-col gap-1 rounded-[22px] bg-white px-4 py-3 text-center">
        <span className="text-sm">
          جولة {ar(game.round + 1)} من {ar(game.totalRounds)} · لقيتوا {ar(found)} من {ar(game.slots.length)}
        </span>
        <span className="font-display text-2xl leading-snug">{game.title}</span>
      </div>

      {game.phase === "guess" && myTurn ? (
        <form onSubmit={submit} className="flex flex-1 flex-col justify-center gap-3">
          <p className="text-center font-display text-3xl">دوركم! ⏱️ {ar(game.secsLeft)}</p>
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
          <span className="text-center text-sm">أول جواب يوصل من فريقك هو اللي ينحسب</span>
        </form>
      ) : (
        <Center
          mood={game.phase === "roundEnd" ? "wow" : "think"}
          title={game.phase === "roundEnd" ? "خلصت الجولة 👀" : `الدور على ${t(game.turn).emoji} ${t(game.turn).name}`}
          body={lastLine ?? "فكّروا بجوابكم للدور الجاي 🧠"}
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        {(["a", "b"] as TeamId[]).map((id) => (
          <div
            key={id}
            className={`flex flex-col items-center rounded-[18px] p-2.5 ${id === "a" ? "bg-saffron" : "bg-mint"} ${game.turn === id && game.phase === "guess" ? "ring-[3px] ring-coffee" : ""}`}
          >
            <span className="text-sm">
              {t(id).emoji} {t(id).name}
            </span>
            <span className="font-display text-3xl">{ar(game.scores[id])}</span>
          </div>
        ))}
      </div>
    </>
  );
}
