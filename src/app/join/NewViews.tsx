"use client";

import { useEffect, useRef, useState } from "react";
import { type EmojiState, type FunnyState, type LettersState, type LiesState, type PlayerAction, type PasswordState, type PrivateData, type TrapState, type WaveState, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import Dallool from "@/components/Dallool";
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
  check,
}: {
  placeholder: string;
  button: string;
  onSend: (text: string) => void;
  max?: number;
  disabled?: boolean;
  keepText?: boolean;
  /** يرجّع رسالة لو النص ما ينقبل */
  check?: (text: string) => string | null;
}) {
  const [text, setText] = useState("");
  const problem = text.trim() && check ? check(text.trim()) : null;
  return (
    <div className="flex flex-col gap-1">
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const t = text.trim();
        if (!t || disabled || problem) return;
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
        disabled={disabled || !text.trim() || !!problem}
        className="shrink-0 rounded-[18px] bg-cardamom px-5 font-display text-2xl text-white shadow-[0_4px_0_#2c7a37] active:translate-y-1 active:shadow-none disabled:opacity-40"
      >
        {button}
      </button>
    </form>
    {problem && <span className="text-center font-medium text-shemagh">{problem}</span>}
    {!problem && text.length >= max - 15 && (
      <span className="text-center text-sm opacity-70">
        {text.length >= max ? `وصلت الحد (${ar(max)} حرف)` : `باقي ${ar(max - text.length)} حرف`}
      </span>
    )}
    </div>
  );
}

/** على نفس الموجة: التلميح بدون أرقام (رقم يكشف مكان الهدف على طول) */
export const HAS_DIGITS = /[0-9٠-٩۰-۹٪%]/;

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
          لغز {ar(game.index + 1)} من {ar(game.total)} – {game.puzzle.category}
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
          <div key={c} className={`flex items-center justify-between rounded-[16px] px-4 py-2 text-xl ${!text ? "bg-white opacity-60" : bad ? "bg-rose" : pts !== undefined && pts > 0 && pts < 10 ? "bg-saffron/60" : "bg-mint"}`}>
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

export function LiesPlayer({
  game,
  myId,
  send,
  trap = false,
  numeric = null,
}: {
  game: LiesState;
  myId: string;
  send: Send;
  trap?: boolean;
  numeric?: { prefix: string; suffix: string } | null;
}) {
  const lie = trap ? "فخ" : "كذبة";
  const yourLie = trap ? "فخك" : "كذبتك";
  const [mine, setMine] = useState<{ rid: string; text: string } | null>(null);
  const [picked, setPicked] = useState<{ rid: string; id: string } | null>(null);
  const me = game.players.find((p) => p.id === myId);
  if (!me) return <Center mood="think" title="اللعبة بدأت 🤥" body="تابع من التلفزيون، وتلعب الجاية." />;
  const myScore = game.scores[myId] ?? 0;
  if (game.phase === "over") return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body="الترتيب على التلفزيون 📺" />;
  if (game.phase === "ready" || !game.question) return <Center mood="think" title="عيونك على التلفزيون 👀" body="معلومة غريبة جاية. اكتب كذبة تقنعهم فيها!" />;
  const q = game.question.text.replace("____", "ـــ؟ـــ");
  const hit = game.truthHits.includes(myId);
  const myLie = mine?.rid === game.rid ? mine.text : null;

  if (game.phase === "write") {
    const done = game.submittedIds.includes(myId) && !hit;
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between text-[15px]">
          <span>
            {trap ? "جولة" : "سؤال"} {ar(game.index + 1)} من {ar(game.total)} – {game.question.category}
          </span>
          <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
        </div>
        <p className="rounded-[20px] bg-white p-4 text-center text-xl font-medium leading-relaxed">{q}</p>
        {done ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <p className="font-display text-4xl">{yourLie} جاهز{trap ? "" : "ة"} 😏</p>
            {myLie && <p className="text-2xl">«{myLie}»</p>}
            <p>
              كتبوا {ar(game.submittedIds.length)} من {ar(game.players.length)}…
            </p>
          </div>
        ) : (
          <>
            {hit && <p className="pop-in rounded-[16px] bg-saffron p-3 text-center text-lg font-bold">كتبت الجواب الصح! 😅 اكتب {lie} ثاني{trap ? "" : "ة"} عشان ما تكشفه</p>}
            <SendBox
              key={`${game.rid}-${hit}`}
              placeholder={numeric ? "اكتب رقم، مثل ١٢" : trap ? "اكتب جواب غلط مقنع" : "اكتب كذبة مقنعة"}
              check={numeric ? (t) => (/[0-9٠-٩]/.test(t) ? null : "الجواب رقم: اكتبه بالأرقام 🔢") : undefined}
              button="ثبّت"
              max={50}
              onSend={(text) => {
                setMine({ rid: game.rid, text });
                send({ type: "lies-write", from: myId, rid: game.rid, text });
              }}
            />
            {numeric && (
              <p className="rounded-[16px] bg-saffron/60 p-3 text-center font-medium">
                🔢 الجواب رقم: اكتب الرقم بس{(numeric.prefix + numeric.suffix).trim() ? `، ويطلع كذا: «${`${numeric.prefix}١٢${numeric.suffix}`.trim()}»` : ""}
              </p>
            )}
            <p className="text-center opacity-70">نقاطك تزيد مع كل واحد يطيح بـ{yourLie}</p>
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
      <p className="text-lg opacity-70">{trap ? "الجواب الصح" : "الحقيقة"}</p>
      <p className="font-display text-4xl">✅ {truth?.text}</p>
      <p className="text-xl">{!myVote ? "ما صوّتت 😴" : right ? "لقطتها! 👏" : "انضحك عليك 😅"}</p>
      {myOpt && <p className="text-xl">{fooled ? `طاح بـ${yourLie} ${ar(fooled)} 😏` : `محد طاح بـ${yourLie}`}</p>}
      <p className="font-display text-6xl" dir="ltr">
        +{ar(game.points?.[myId] ?? 0)}
      </p>
      <p className="opacity-70">مجموعك: {ar(myScore)}</p>
    </div>
  );
}

/** كلمة السر بالجوال: الملمّح يشوف الكلمة ويكتب تلميحة، وفريقه يخمّن، والباقي يتابع */
export function PasswordPlayer({ game, secret, myId, send }: { game: PasswordState; secret: PrivateData; myId: string; send: Send }) {
  const me = game.players.find((p) => p.id === myId);
  if (!me) return <Center mood="think" title="اللعبة بدأت 🔑" body="تابع من التلفزيون، وتلعب الجاية." />;
  const team = game.teams.find((t) => t.id === me.team);
  const turnTeam = game.teams.find((t) => t.id === game.turn);
  if (game.phase === "over") return <Center mood="wow" title={`${team?.emoji ?? ""} ${team?.name ?? ""}: ${ar(game.scores[me.team])}`} body="النتيجة على التلفزيون 📺" />;
  const iGive = game.givers[me.team] === myId;
  const word = secret?.kind === "pw-word" && secret.rid === game.rid ? secret.word : null;
  const myTurn = game.turn === me.team;
  const clues = (
    <div className="flex flex-wrap justify-center gap-2">
      {game.clues.map((c, i) => (
        <span key={i} className={`rounded-full px-3 py-1 text-lg font-medium ${c.team === "a" ? "bg-saffron/70" : "bg-mint"}`}>
          {c.text}
          {c.guess ? ` ← ${c.guess} ${c.ok ? "✅" : "❌"}` : ""}
        </span>
      ))}
    </div>
  );
  if (game.phase === "reveal")
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <p className="opacity-70">كلمة السر</p>
        <p className="font-display text-5xl">{game.word}</p>
        <p className="text-xl">{game.winner ? (game.winner === me.team ? "جبتوها! 🎉" : "جابها الفريق الثاني 😅") : "محد جابها"}</p>
        {clues}
      </div>
    );
  const timer = (
    <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
  );
  if (iGive) {
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">أنت الملمّح 🔑</span>
          {game.phase !== "ready" && timer}
        </div>
        <div className="rounded-[24px] bg-coffee p-5 text-center text-paper">
          <p className="opacity-80">كلمة السر</p>
          <p className="font-display text-5xl">{word ?? "…"}</p>
        </div>
        {game.phase === "clue" && myTurn && word ? (
          <>
            {game.rejected && <p className="pop-in rounded-[16px] bg-rose p-3 text-center font-bold">{game.rejected}</p>}
            <SendBox
              key={`${game.rid}-${game.clues.length}`}
              placeholder="تلميحة من كلمة وحدة"
              button="أرسل"
              max={24}
              check={(t) => (/\s/.test(t) ? "كلمة وحدة بس" : null)}
              onSend={(text) => send({ type: "pw-clue", from: myId, rid: game.rid, text })}
            />
            <p className="text-center text-sm opacity-70">لا تكتب الكلمة نفسها ولا جزء منها</p>
          </>
        ) : (
          <p className="text-center text-lg">
            {game.phase === "ready" ? "جهّز أول تلميحة 🤔" : game.phase === "guess" ? `${turnTeam?.emoji} يخمّنون…` : `دور ملمّح ${turnTeam?.emoji} ${turnTeam?.name}`}
          </p>
        )}
        {clues}
      </div>
    );
  }
  if (game.seen?.[me.team]?.includes(myId) && game.phase !== "ready")
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="rounded-[24px] bg-sand p-5 text-center">
          <p className="opacity-80">لمّحت بهالكلمة، فما تخمّن 🤫</p>
          <p className="font-display text-4xl">{word ?? "…"}</p>
        </div>
        <p className="text-center text-lg">
          {game.turn === me.team && game.givers[me.team] ? `الحين يلمّح ${game.players.find((p) => p.id === game.givers[me.team])?.name ?? ""}` : `دور ${turnTeam?.emoji} ${turnTeam?.name}`}
        </p>
        {clues}
      </div>
    );
  if (game.phase === "guess" && myTurn) {
    const last = game.clues[game.clues.length - 1];
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">خمّن كلمة السر 🤔</span>
          {timer}
        </div>
        {last && <p className="rounded-[20px] bg-white p-4 text-center font-display text-4xl">{last.text}</p>}
        <SendBox
          key={`${game.rid}-${game.clues.length}`}
          placeholder="وش الكلمة؟"
          button="جاوب"
          max={40}
          onSend={(text) => send({ type: "pw-guess", from: myId, rid: game.rid, text })}
        />
        <p className="text-center text-sm opacity-70">تخمين واحد للفريق، فاتفقوا قبل 😉</p>
        {clues}
      </div>
    );
  }
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <Dallool mood="think" className="h-[120px] w-[100px]" />
      <p className="font-display text-3xl">
        {game.phase === "ready"
          ? "عيونك على التلفزيون 👀"
          : myTurn
            ? "ملمّح فريقك يكتب… ✍️"
            : `دور ${turnTeam?.emoji} ${turnTeam?.name}`}
      </p>
      <p className="opacity-70">كل التلميحات تفيدك، حتى تلميحات الفريق الثاني!</p>
      {clues}
    </div>
  );
}

/** الفخ بالجوال: اللي دوره يختار الفئة، والباقي نفس «كذبة ولا حقيقة» */
export function TrapPlayer({ game, myId, send }: { game: TrapState; myId: string; send: Send }) {
  const [picked, setPicked] = useState<string | null>(null);
  const me = game.players.find((p) => p.id === myId);
  if (!me) return <Center mood="think" title="اللعبة بدأت 🪤" body="تابع من التلفزيون، وتلعب الجاية." />;
  if (game.phase === "pick") {
    const chooser = game.players.find((p) => p.id === game.chooser);
    if (game.chooser !== myId)
      return <Center mood="think" title={`${chooser?.emoji ?? ""} ${chooser?.name ?? ""} يختار الفئة`} body="جهّز نفسك، بتكتب فخ يطيّح فيه الباقين 😏" />;
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xl font-bold">دورك تختار الفئة 🎯</span>
          <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
        </div>
        <div className="flex flex-col gap-2">
          {(game.choices ?? []).map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={picked === game.rid}
              onClick={() => {
                setPicked(game.rid);
                send({ type: "trap-pick", from: myId, rid: game.rid, category: c.id });
                sfx.pop();
              }}
              className="rounded-[18px] bg-white px-4 py-4 text-start text-2xl font-medium disabled:opacity-50"
            >
              {c.emoji} {c.name}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (game.phase === "ready" || (!game.question && game.phase !== "over"))
    return <Center mood="think" title="عيونك على التلفزيون 👀" body="السؤال جاي. اكتب جواب غلط مقنع!" />;
  const asLies: LiesState = {
    ...game,
    kind: "lies",
    phase: game.phase,
    question: game.question ? { text: game.question.text, category: game.question.category } : null,
  };
  return <LiesPlayer game={asLies} myId={myId} send={send} trap numeric={game.question?.numeric ?? null} />;
}

/** المقياس بالجوال: مؤشر يتحرك بين الطرفين (من ٠ إلى ١٠٠) */
function WaveBar({ card, value, target, onChange }: { card: { left: string; right: string }; value: number | null; target?: number | null; onChange?: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const setFrom = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r || !onChange) return;
    onChange(Math.round(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100))));
  };
  return (
    <div className="flex flex-col gap-2" dir="ltr">
      <div className="flex justify-between gap-2 text-lg font-bold">
        <span>{card.left}</span>
        <span>{card.right}</span>
      </div>
      <div
        ref={ref}
        role={onChange ? "slider" : undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? undefined}
        tabIndex={onChange ? 0 : undefined}
        onKeyDown={(e) => {
          if (!onChange) return;
          if (e.key === "ArrowLeft") onChange(Math.max(0, (value ?? 50) - 2));
          if (e.key === "ArrowRight") onChange(Math.min(100, (value ?? 50) + 2));
        }}
        onPointerDown={(e) => {
          if (!onChange) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setFrom(e.clientX);
        }}
        onPointerMove={(e) => {
          if (onChange && e.buttons) setFrom(e.clientX);
        }}
        className="relative h-20 touch-none rounded-full border-4 border-coffee bg-gradient-to-r from-sky-200 via-paper to-rose"
      >
        {target != null && (
          <div className="absolute inset-0 overflow-hidden rounded-full">
            <div className="absolute inset-y-0 bg-saffron/70" style={{ left: `${Math.max(0, target - 10)}%`, width: `${Math.min(100, target + 10) - Math.max(0, target - 10)}%` }} />
            <div className="absolute inset-y-0 bg-cardamom" style={{ left: `${Math.max(0, target - 5)}%`, width: `${Math.min(100, target + 5) - Math.max(0, target - 5)}%` }} />
          </div>
        )}
        {value != null && <div className="absolute inset-y-[-10px] w-3 -translate-x-1/2 rounded-full bg-shemagh shadow" style={{ left: `${value}%` }} />}
      </div>
    </div>
  );
}

export function WavePlayer({ game, secret, myId, send }: { game: WaveState; secret: PrivateData; myId: string; send: Send }) {
  const [val, setVal] = useState<{ rid: string; v: number } | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const me = game.players.find((p) => p.id === myId);
  if (!me) return <Center mood="think" title="اللعبة بدأت 📡" body="تابع من التلفزيون، وتلعب الجاية." />;
  const myScore = game.scores[myId] ?? 0;
  if (game.phase === "over") return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body="الترتيب على التلفزيون 📺" />;
  const giver = game.players.find((p) => p.id === game.giverId);
  const amGiver = game.giverId === myId;
  if (game.phase === "ready") return <Center mood="think" title={amGiver ? "دورك تلمّح! 📡" : `${giver?.name ?? ""} يلمّح 📡`} body="عيونك على التلفزيون" />;
  const target = secret?.kind === "wave-target" && secret.round === game.rid ? secret.target : null;

  if (game.phase === "reveal") {
    return (
      <div className="anim-in flex flex-1 flex-col justify-center gap-4 text-center">
        <WaveBar card={game.card} value={game.guesses?.[myId] ?? null} target={game.target} />
        <p className="text-xl">{amGiver ? "نقاطك من تخمينات الباقين" : game.guesses?.[myId] === undefined ? "ما لحقت تخمّن 😅" : "تخمينك"}</p>
        <p className="font-display text-6xl" dir="ltr">
          +{ar(game.points?.[myId] ?? 0)}
        </p>
        <p className="opacity-70">مجموعك: {ar(myScore)}</p>
      </div>
    );
  }

  if (amGiver) {
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">أنت الملمّح 📡</span>
          <span className="rounded-full bg-white px-3 py-1 font-display text-xl">⏱️ {ar(game.secsLeft)}</span>
        </div>
        <p className="text-center text-lg">الهدف بالأخضر 👇 اكتب كلمة أو شي يوصّلهم له، بدون أرقام</p>
        <WaveBar card={game.card} value={null} target={target} />
        {game.phase === "clue" && sent !== game.rid ? (
          <SendBox
            placeholder="تلميحك (مثال: شاي الصبح)"
            button="أرسل"
            max={40}
            check={(t) => (HAS_DIGITS.test(t) ? "بدون أرقام 🙅 اكتبها بكلمات توصّلهم" : null)}
            onSend={(text) => {
              setSent(game.rid);
              send({ type: "wave-clue", from: myId, rid: game.rid, text });
            }}
          />
        ) : (
          <p className="text-center text-xl">تلميحك: «{game.clue ?? "…"}» – ننتظر تخميناتهم 👀</p>
        )}
      </div>
    );
  }

  if (game.phase === "clue") return <Center mood="think" title={`${giver?.name ?? ""} يفكّر بتلميح… 🤔`} body={`\u2066${game.card.left} ←→ ${game.card.right}\u2069`} />;

  const done = sent === game.rid || game.submittedIds.includes(myId);
  const v = val?.rid === game.rid ? val.v : 50;
  // لازم يحرّك المؤشر مرة على الأقل، عشان ما يثبّت النص بالغلط
  const moved = val?.rid === game.rid;
  return (
    <div className="anim-in flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-lg">تلميح {giver?.name}:</span>
        <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
      </div>
      <p className="text-center font-display text-4xl">«{game.clue}»</p>
      <WaveBar card={game.card} value={v} onChange={done ? undefined : (n) => setVal({ rid: game.rid, v: n })} />
      {done ? (
        <p className="text-center text-xl">ثبّتت 🎯 ننتظر الباقين…</p>
      ) : (
        <>
          <p className="text-center opacity-70">حرّك المؤشر لين تحس إنه بمكانه</p>
          <button
            type="button"
            disabled={!moved}
            onClick={() => {
              setSent(game.rid);
              send({ type: "wave-guess", from: myId, rid: game.rid, value: v });
              sfx.pop();
            }}
            className="h-16 rounded-[20px] bg-cardamom font-display text-3xl text-white shadow-[0_5px_0_#2c7a37] active:translate-y-1 active:shadow-none disabled:opacity-40"
          >
            {moved ? "ثبّت هنا 🎯" : "حرّك المؤشر أول 👆"}
          </button>
        </>
      )}
    </div>
  );
}

export function FunnyPlayer({ game, myId, send }: { game: FunnyState; myId: string; send: Send }) {
  const [mine, setMine] = useState<{ rid: string; text: string } | null>(null);
  const [picked, setPicked] = useState<{ rid: string; id: string } | null>(null);
  const me = game.players.find((p) => p.id === myId);
  if (!me) return <Center mood="think" title="اللعبة بدأت 😂" body="تابع من التلفزيون، وتلعب الجاية." />;
  const myScore = game.scores[myId] ?? 0;
  if (game.phase === "over") return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body="الترتيب على التلفزيون 📺" />;
  if (game.phase === "ready" || !game.prompt) return <Center mood="happy" title="عيونك على التلفزيون 👀" body="سؤال جاي، وأطرف جواب ياخذ الأصوات." />;
  const q = game.prompt.replace("____", "…");
  const myText = mine?.rid === game.rid ? mine.text : null;

  if (game.phase === "write") {
    const done = myText !== null || game.submittedIds.includes(myId);
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between text-[15px]">
          <span>
            سؤال {ar(game.index + 1)} من {ar(game.total)}
          </span>
          <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
        </div>
        <p className="rounded-[20px] bg-white p-4 text-center text-xl font-medium leading-relaxed">{q}</p>
        {done ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
            <p className="font-display text-4xl">جوابك جاهز 😎</p>
            {myText && <p className="text-2xl">«{myText}»</p>}
          </div>
        ) : (
          <SendBox
            key={game.rid}
            placeholder="أطرف جواب عندك"
            button="ثبّت"
            max={70}
            onSend={(text) => {
              setMine({ rid: game.rid, text });
              send({ type: "funny-write", from: myId, rid: game.rid, text });
            }}
          />
        )}
      </div>
    );
  }

  const choice = picked?.rid === game.rid ? picked.id : null;
  if (game.phase === "vote") {
    const voted = choice || game.votedIds.includes(myId);
    const others = (game.options ?? []).filter((o) => !(o.authors ?? [o.author]).includes(myId));
    return (
      <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">أي جواب ضحّكك؟ 😂</span>
          <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>⏱️ {ar(game.secsLeft)}</span>
        </div>
        <div className="flex flex-col gap-2 overflow-auto">
          {others.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={!!voted}
              onClick={() => {
                setPicked({ rid: game.rid, id: o.id });
                send({ type: "funny-vote", from: myId, rid: game.rid, option: o.id });
                sfx.pop();
              }}
              className={`rounded-[18px] px-4 py-3.5 text-start text-xl font-medium transition ${choice === o.id ? "bg-cardamom text-white" : "bg-white disabled:opacity-50"}`}
            >
              {o.text}
            </button>
          ))}
        </div>
        {voted && <p className="text-center">صوّتت ✅ ننتظر الباقين…</p>}
      </div>
    );
  }

  const myVotes = Object.values(game.votes ?? {}).filter((c) => (game.options?.find((o) => o.id === c)?.authors ?? []).includes(myId)).length;
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <p className="text-xl">{game.options?.some((o) => (o.authors ?? [o.author]).includes(myId)) ? (myVotes ? `جوابك ضحّك ${ar(myVotes)} 😂` : "جوابك ما جاب أصوات هالمرة 😅") : "ما كتبت جواب 😴"}</p>
      <p className="font-display text-6xl" dir="ltr">
        +{ar(game.points?.[myId] ?? 0)}
      </p>
      <p className="opacity-70">مجموعك: {ar(myScore)}</p>
    </div>
  );
}
