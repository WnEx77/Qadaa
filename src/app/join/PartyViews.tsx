"use client";

import { countAr, SECS } from "@/lib/room";
import { ask } from "@/components/Dialogs";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { INK_COLORS, INK_H, INK_SIZES, INK_W, type InkOp, type Stroke, applyOps, fullOps, paint } from "@/lib/ink";
import { type ColorState, type DrawState, type PlayerAction, type PrivateData, type ProverbState, type WhoisState, ar, drawChannelName, supabase } from "@/lib/room";
import { type Hsb, colorWordIn, css, round1, verdict } from "@/lib/colors";
import { sfx } from "@/lib/sound";
import { Center } from "./PlayerViews";
import { SendBox } from "./NewViews";

type Send = (a: PlayerAction) => void;
const LEVEL = ["", "سهلة", "متوسطة", "صعبة"];
const LEVEL_BG = ["", "bg-mint", "bg-saffron", "bg-rose"];

/* ———————————— ارسمها ———————————— */

export function DrawPlayer({
  game,
  card,
  myId,
  code,
  send,
}: {
  game: DrawState;
  card: Extract<PrivateData, { kind: "draw-word" }> | null;
  myId: string;
  code: string;
  send: Send;
}) {
  const me = game.drawerId === myId;
  const drawer = game.players.find((p) => p.id === game.drawerId);
  const drawerName = drawer ? `${drawer.emoji} ${drawer.name}` : "؟";
  const myScore = game.scores[myId] ?? 0;
  const myCard = card && card.round === game.round ? card : null;

  if (game.phase === "over") return <Center mood="wow" title="خلصت الرسومات! 🎨" body={`نقاطك: ${ar(myScore)} – النتيجة على التلفزيون 📺`} />;

  if (game.phase === "reveal") {
    const got = game.guessedIds.includes(myId);
    return (
      <Center
        mood={me ? (game.guessedIds.length ? "wow" : "sad") : got ? "wow" : "sad"}
        title={`كانت: ${game.word ?? ""}`}
        body={
          me
            ? game.guessedIds.length
              ? `${ar(game.guessedIds.length)} عرفوا رسمتك 🎉`
              : "محد عرفها 😅"
            : got
              ? "عرفتها! 🎉"
              : "فاتتك هالمرة 😅"
        }
      />
    );
  }

  if (me) {
    if (game.phase === "choose") {
      if (!myCard?.options) return <Center mood="think" title="دورك ترسم! 🎨" body="لحظة، نجهّز الكلمات…" />;
      return (
        <div className="anim-in flex flex-1 flex-col justify-center gap-4">
          <p className="text-center font-display text-4xl">دورك ترسم! 🎨</p>
          <p className="text-center text-lg">اختر كلمة، ولا تقولها لأحد 🤫 ({ar(game.secsLeft)})</p>
          {myCard.options.map((w, i) => (
            <button
              key={w}
              type="button"
              onClick={() => send({ type: "draw-pick", from: myId, round: game.round, index: i })}
              className={`flex items-center justify-between rounded-[22px] px-5 py-4 text-start active:scale-95 ${LEVEL_BG[i + 1]}`}
            >
              <span className="font-display text-3xl">{w}</span>
              <span className="rounded-full bg-white/70 px-3 py-1 text-sm">{LEVEL[i + 1]}</span>
            </button>
          ))}
        </div>
      );
    }
    return <DrawPad game={game} word={myCard?.word ?? null} code={code} />;
  }

  // اللي يخمّنون
  if (game.phase === "choose") return <Center mood="think" title={`${drawerName} يختار كلمة`} body="جهّزوا تخميناتكم ✍️" />;
  return <GuessBox key={game.round} game={game} myId={myId} send={send} />;
}

function GuessBox({ game, myId, send }: { game: DrawState; myId: string; send: Send }) {
  const [text, setText] = useState("");
  const got = game.guessedIds.includes(myId);
  const mine = [...game.feed].reverse().find((f) => f.by === myId);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-lg">عيونكم على التلفزيون 📺</span>
        <span className={`rounded-full px-3 py-1 font-display text-2xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
          ⏱️ {ar(game.secsLeft)}
        </span>
      </div>
      <p className="text-center font-display text-4xl tracking-[0.15em]" dir="rtl">
        {game.hint}
      </p>
      {got ? (
        <Center mood="wow" title="عرفتها! ✅" body={`نقاطك: ${ar(game.scores[myId] ?? 0)}`} />
      ) : (
        <>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = text.trim();
              if (!t) return;
              send({ type: "draw-guess", from: myId, round: game.round, text: t });
              setText("");
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="وش يرسم؟"
              maxLength={30}
              autoComplete="off"
              enterKeyHint="send"
              className="h-14 min-w-0 flex-1 rounded-2xl bg-white px-4 text-xl ring-2 ring-coffee/15 focus:outline-none focus:ring-coffee/50"
              aria-label="تخمينك"
            />
            <button type="submit" className="h-14 rounded-2xl bg-shemagh px-5 font-display text-2xl text-white">
              أرسل
            </button>
          </form>
          {mine && (
            <p key={mine.n} className={`pop-in rounded-2xl px-4 py-2 text-center text-lg ${mine.near ? "bg-saffron" : "bg-sand"}`}>
              {mine.near ? "قريب مرة! 🔥 عدّل حرف" : `«${mine.text}» لا، جرّب ثاني`}
            </p>
          )}
          <p className="text-center opacity-70">تقدر تخمّن كثير، وكل ما عرفتها أسرع نقاطك أكثر</p>
        </>
      )}
    </div>
  );
}

/** لوحة الرسّام: يرسم بإصبعه، والخطوط تروح للتلفزيون أول بأول */
function DrawPad({ game, word, code }: { game: DrawState; word: string | null; code: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const pending = useRef<InkOp[]>([]);
  const current = useRef<string | null>(null);
  const last = useRef<[number, number] | null>(null);
  const chRef = useRef<RealtimeChannel | null>(null);
  const [color, setColor] = useState(INK_COLORS[0]);
  const [size, setSize] = useState(INK_SIZES[1]);
  const round = game.round;

  const repaint = useCallback(() => {
    const c = canvasRef.current;
    if (c) paint(c, strokes.current);
  }, []);

  // قناة الرسم: نرسل الخطوط كل ٨٠ جزء من الثانية
  useEffect(() => {
    strokes.current = [];
    repaint();
    const ch = supabase().channel(drawChannelName(code), { config: { broadcast: { self: false } } });
    chRef.current = ch;
    const sendFull = () => {
      const ops = fullOps(strokes.current);
      // نقسمها عشان ما تكون الرسالة كبيرة
      for (let i = 0; i < ops.length; i += 40) ch.send({ type: "broadcast", event: "ink", payload: { round, ops: ops.slice(i, i + 40) } });
    };
    ch.on("broadcast", { event: "ink-need" }, ({ payload }) => {
      if ((payload as { round: string }).round === round) sendFull();
    }).subscribe((s) => {
      if (s === "SUBSCRIBED") sendFull();
    });
    const t = setInterval(() => {
      if (!pending.current.length) return;
      const ops = mergeOps(pending.current);
      pending.current = [];
      ch.send({ type: "broadcast", event: "ink", payload: { round, ops } });
    }, 80);
    return () => {
      clearInterval(t);
      void ch.unsubscribe();
      chRef.current = null;
    };
  }, [code, round, repaint]);

  const push = (op: InkOp) => {
    pending.current.push(op);
    strokes.current = applyOps(strokes.current, [op]);
    repaint();
  };

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * INK_W);
    const y = Math.round(((e.clientY - r.top) / r.height) * INK_H);
    return [Math.max(0, Math.min(INK_W, x)), Math.max(0, Math.min(INK_H, y))];
  };

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-[18px] bg-coffee px-4 py-2 font-display text-3xl text-paper">{word ?? "…"}</span>
        <span className={`rounded-full px-3 py-1 font-display text-2xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
          ⏱️ {ar(game.secsLeft)}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={INK_W}
        height={INK_H}
        className="w-full touch-none rounded-[20px] bg-white shadow-[0_4px_0_rgba(59,36,24,0.15)]"
        style={{ aspectRatio: "4 / 3" }}
        aria-label="لوحة الرسم"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const id = Math.random().toString(36).slice(2, 8);
          const p = point(e);
          current.current = id;
          last.current = p;
          push(["s", id, color, size, ...p]);
        }}
        onPointerMove={(e) => {
          const id = current.current;
          if (!id || !last.current) return;
          const p = point(e);
          if (Math.hypot(p[0] - last.current[0], p[1] - last.current[1]) < 4) return;
          last.current = p;
          push(["a", id, ...p]);
        }}
        onPointerUp={() => {
          current.current = null;
          last.current = null;
        }}
        onPointerCancel={() => {
          current.current = null;
          last.current = null;
        }}
      />
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="اللون">
        {INK_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={color === c}
            aria-label={c === "#FFFFFF" ? "ممحاة" : "لون"}
            onClick={() => setColor(c)}
            className={`grid h-10 w-10 place-items-center rounded-full ring-2 ${color === c ? "scale-110 ring-4 ring-coffee" : "ring-coffee/20"}`}
            style={{ background: c }}
          >
            {c === "#FFFFFF" ? "🧽" : ""}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        {INK_SIZES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSize(s)}
            aria-label={`سماكة ${s}`}
            aria-pressed={size === s}
            className={`grid h-11 w-11 place-items-center rounded-full bg-white ${size === s ? "ring-4 ring-coffee" : ""}`}
          >
            <span className="rounded-full bg-coffee" style={{ width: s / 2 + 4, height: s / 2 + 4 }} />
          </button>
        ))}
        <button type="button" onClick={() => push(["u"])} className="ms-auto h-11 rounded-full bg-white px-4 font-medium">
          ↩️ تراجع
        </button>
        <button
          type="button"
          onClick={async () => {
            if (!strokes.current.length) return;
            const ok = await ask({
              title: "تمسح الرسمة؟",
              body: "كل اللي رسمته بيروح، وتبدأ من جديد.",
              yes: "امسحها",
              danger: true,
            });
            if (ok) push(["c"]);
          }}
          className="h-11 rounded-full bg-rose px-4 font-medium"
        >
          🗑️
        </button>
      </div>
      <p className="text-center text-sm opacity-70">
        {game.guessedIds.length ? `${ar(game.guessedIds.length)} عرفوها ✅` : "لا تكتب حروف ولا أرقام بالرسمة 😉"}
      </p>
    </div>
  );
}

/** يدمج نقاط نفس الخط في أمر واحد عشان الرسائل تكون أقل */
function mergeOps(ops: InkOp[]): InkOp[] {
  const out: InkOp[] = [];
  for (const op of ops) {
    const prev = out[out.length - 1];
    if (op[0] === "a" && prev && (prev[0] === "a" || prev[0] === "s") && prev[1] === op[1]) {
      (prev as number[]).push(...(op.slice(2) as number[]));
    } else out.push([...op] as InkOp);
  }
  return out;
}

/* ———————————— مين فينا؟ ———————————— */

export function WhoisPlayer({ game, myId, send }: { game: WhoisState; myId: string; send: Send }) {
  const [voted, setVoted] = useState<{ qid: string; target: string } | null>(null);
  const myVote = voted?.qid === game.qid ? voted.target : null;
  const others = game.players.filter((p) => p.id !== myId);
  const name = (id: string) => {
    const p = game.players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "؟";
  };
  const myTitles = game.titles[myId] ?? [];

  if (!game.players.some((p) => p.id === myId)) {
    return <Center mood="think" title="اللعبة بدأت 👀" body="تابع من التلفزيون، وتلعب الجاية." />;
  }

  if (game.phase === "over") {
    return (
      <>
        <Center
          mood={myTitles.length ? "wow" : "happy"}
          title={myTitles.length ? `أخذت ${myTitles.length === 1 ? "لقب واحد" : myTitles.length === 2 ? "لقبين" : `${ar(myTitles.length)} ألقاب`}!` : "نجيت من الألقاب 😇"}
        />
        <div className="flex flex-wrap justify-center gap-2">
          {myTitles.map((t, i) => (
            <span key={i} className="pop-in rounded-full bg-saffron px-4 py-2 text-lg">
              {t}
            </span>
          ))}
        </div>
      </>
    );
  }

  if (game.phase === "reveal") {
    const won = game.winners?.includes(myId);
    const mine = game.tally?.[myId] ?? 0;
    return (
      <Center
        mood={won ? "wow" : "happy"}
        title={won ? `صرت «${game.title}» 😂` : game.winners?.length ? `${game.winners.map(name).join(" و ")}` : "محد صوّت 😅"}
        body={mine ? `جاك ${countAr(mine, ["صوت واحد", "صوتين", "أصوات", "صوت"])}` : "ما جاك ولا صوت 😇"}
      />
    );
  }

  const done = myVote !== null || game.votedIds.includes(myId);
  return (
    <div className="anim-in flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between text-[15px]">
        <span>
          سؤال {ar(game.index + 1)} من {ar(game.total)}
        </span>
        <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>
          ⏱️ {ar(game.secsLeft)}
        </span>
      </div>
      <p className="text-center font-display text-3xl leading-snug">{game.question}</p>
      {done ? (
        <Center
          mood="think"
          title="صوتك وصل ✅"
          body={`${myVote ? `اخترت ${name(myVote)} – ` : ""}صوّت ${ar(game.votedIds.length)} من ${ar(game.players.length)}`}
        />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {others.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setVoted({ qid: game.qid, target: p.id });
                sfx.pop();
                send({ type: "whois-vote", from: myId, qid: game.qid, target: p.id });
              }}
              className="flex h-20 flex-col items-center justify-center rounded-2xl bg-white text-lg font-medium active:scale-95"
            >
              <span className="text-3xl">{p.emoji}</span>
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ———————————— كمّل المثل ———————————— */

export function ProverbPlayer({
  game,
  myId,
  isPresenter,
  presenter,
  send,
}: {
  game: ProverbState;
  myId: string;
  isPresenter: boolean;
  presenter: { question: string | null; answer: string | null } | null;
  send: Send;
}) {
  const [pressed, setPressed] = useState(-1);
  const myScore = game.scores[myId] ?? 0;
  const name = (id: string | null) => {
    const p = game.players.find((x) => x.id === id);
    return p ? `${p.emoji} ${p.name}` : "؟";
  };

  // المقدّم: يشوف المثل كامل ويحكم
  if (isPresenter) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-col gap-2 rounded-[22px] bg-shemagh p-4 text-white">
          <span className="text-sm">🎤 للمقدّم بس</span>
          <span className="font-display text-2xl leading-snug">
            {presenter?.question} <span className="text-saffron">{presenter?.answer}</span>
          </span>
        </div>
        {game.phase === "buzzed" && game.buzz ? (
          <>
            <p className="text-center font-display text-3xl">🔔 {game.buzz.name} ضغط</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => send({ type: "verdict", from: myId, seq: game.seq, ok: true })}
                className="h-16 rounded-2xl bg-cardamom font-display text-2xl text-white"
              >
                ✅ صح
              </button>
              <button
                type="button"
                onClick={() => send({ type: "verdict", from: myId, seq: game.seq, ok: false })}
                className="h-16 rounded-2xl bg-coffee font-display text-2xl text-paper"
              >
                ❌ غلط
              </button>
            </div>
          </>
        ) : game.phase === "open" && game.timeUp ? (
          <>
            <p className="text-center font-display text-3xl">⏰ خلص الوقت</p>
            <p className="text-center">الجرس للحين مفتوح. لو محد عرفه اكشفوه</p>
            <button
              type="button"
              onClick={() => send({ type: "verdict", from: myId, seq: game.seq, ok: false })}
              className="h-16 rounded-2xl bg-coffee font-display text-2xl text-paper"
            >
              🙅 محد جاوب، اكشف المثل
            </button>
          </>
        ) : (
          <Center mood="think" title="ننتظر الجرس 🔔" body={`مثل ${ar(game.index + 1)} من ${ar(game.total)}`} />
        )}
      </div>
    );
  }

  if (!game.players.some((p) => p.id === myId)) return <Center mood="think" title="اللعبة بدأت 👀" body="تابع من التلفزيون." />;

  if (game.phase === "over") return <Center mood="wow" title="خلصت الأمثال! 📜" body={`نقاطك: ${ar(myScore)} – النتيجة على التلفزيون 📺`} />;

  if (game.phase === "reveal") {
    const me = game.result?.by === myId && game.result.kind === "correct";
    return <Center mood={me ? "wow" : "happy"} title={me ? "جبتها! 🎉" : `«${game.answer ?? ""}»`} body={`نقاطك: ${ar(myScore)}`} />;
  }

  if (game.phase === "countdown") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <p className="text-xl">جهّز إصبعك 🔔</p>
        <span key={game.secsLeft} className="count-pop font-display text-[120px] leading-none text-shemagh">
          {ar(game.secsLeft)}
        </span>
      </div>
    );
  }

  if (game.phase === "buzzed" && game.buzz) {
    const me = game.buzz.id === myId;
    return (
      <Center
        mood={me ? "wow" : "think"}
        title={
          me
            ? game.timeUp
              ? "⏰ خلص وقتك! ننتظر الحكم"
              : "أنت أول! كمّل المثل بصوت عالي 🗣️"
            : `🔔 ${game.buzz.name} ضغط`
        }
        body={me && game.secsLeft > 0 && !game.timeUp ? `باقي ${countAr(game.secsLeft, SECS)}` : `نقاطك: ${ar(myScore)}`}
      />
    );
  }

  // الجرس مفتوح
  const locked = game.locked.includes(myId);
  const waiting = pressed === game.seq;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      {game.result && (game.result.kind === "wrong" || game.result.kind === "timeout") && (
        <span className="rounded-full bg-rose px-4 py-1.5">
          {game.result.by === myId ? "غلطت ❌ وطلعت من هالمثل" : `${name(game.result.by)} غلط – الفرصة لكم!`}
        </span>
      )}
      <p className="text-lg">المثل على التلفزيون 📺</p>
      <button
        type="button"
        disabled={locked || waiting}
        onClick={() => {
          setPressed(game.seq);
          navigator.vibrate?.(40);
          send({ type: "buzz", from: myId, seq: game.seq });
        }}
        className="grid h-[min(70vw,280px)] w-[min(70vw,280px)] place-items-center rounded-full bg-shemagh font-display text-5xl text-white shadow-[0_12px_0_var(--color-shemagh-dark)] transition active:translate-y-2 active:shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-40"
      >
        {locked ? "❌" : waiting ? "⏳" : "🔔 جرس"}
      </button>
      <span className="text-lg">
        {locked ? "ما تقدر تضغط بهالمثل" : `نقاطك: ${ar(myScore)}`} – ⏱️ {ar(game.secsLeft)}
      </span>
    </div>
  );
}

/* ———————————— تذكّر اللون ———————————— */

/** منتقي لون باللمس: مربع للتشبّع والسطوع، وشريط للدرجة */
export function ColorPicker({ onPick }: { onPick: (c: Hsb) => void }) {
  const [c, setC] = useState<Hsb>(() => ({ h: Math.floor(Math.random() * 360), s: 50, b: 50 }));
  const drag = (el: HTMLElement, e: React.PointerEvent, fn: (x: number, y: number) => void) => {
    const r = el.getBoundingClientRect();
    fn(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
  };
  const square = (e: React.PointerEvent<HTMLDivElement>) =>
    drag(e.currentTarget, e, (x, y) => setC((o) => ({ ...o, s: Math.round(x * 100), b: Math.round((1 - y) * 100) })));
  const strip = (e: React.PointerEvent<HTMLDivElement>) => drag(e.currentTarget, e, (x) => setC((o) => ({ ...o, h: Math.round(x * 359) })));
  const start = (fn: (e: React.PointerEvent<HTMLDivElement>) => void) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    fn(e);
  };
  const move = (fn: (e: React.PointerEvent<HTMLDivElement>) => void) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) fn(e);
  };

  return (
    <div dir="ltr" className="flex flex-col gap-3">
      <div className="h-20 rounded-[20px] border-4 border-white shadow-[0_4px_0_rgba(59,36,24,0.12)]" style={{ background: css(c) }} />
      <div
        role="slider"
        aria-label="قوة اللون والسطوع"
        aria-valuenow={c.s}
        tabIndex={0}
        onPointerDown={start(square)}
        onPointerMove={move(square)}
        className="relative aspect-square w-full touch-none select-none overflow-hidden rounded-[20px]"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${c.h} 100% 50%))`,
        }}
      >
        <span
          className="pointer-events-none absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.35)]"
          style={{ left: `${c.s}%`, top: `${100 - c.b}%`, background: css(c) }}
        />
      </div>
      <div
        role="slider"
        aria-label="درجة اللون"
        aria-valuenow={c.h}
        tabIndex={0}
        onPointerDown={start(strip)}
        onPointerMove={move(strip)}
        className="relative h-12 w-full touch-none select-none rounded-full"
        style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
      >
        <span
          className="pointer-events-none absolute top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.35)]"
          style={{ left: `${(c.h / 359) * 100}%`, background: `hsl(${c.h} 100% 50%)` }}
        />
      </div>
      <button
        type="button"
        onClick={() => onPick(c)}
        className="h-16 rounded-[20px] bg-cardamom font-display text-3xl text-white shadow-[0_5px_0_#2c7a37] active:translate-y-1 active:shadow-none"
      >
        ثبّت ✅
      </button>
    </div>
  );
}

export function ColorPlayer({ game, myId, send, secret = null }: { game: ColorState; myId: string; send: Send; secret?: PrivateData }) {
  const [picked, setPicked] = useState<{ rid: string; c: Hsb } | null>(null);
  const [clueSent, setClueSent] = useState<string | null>(null);
  const mine = picked?.rid === game.rid ? picked.c : null;
  const myScore = game.scores[myId] ?? 0;

  if (!game.players.some((p) => p.id === myId)) {
    return <Center mood="think" title="اللعبة بدأت 🌈" body="تابع من التلفزيون، وتلعب الجاية." />;
  }

  if (game.phase === "over") {
    return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body="الترتيب على التلفزيون 📺" />;
  }

  if (game.phase === "calibrate") {
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <p className="font-display text-3xl">نطابق ألوان التلفزيون 🎨</p>
        <div className="flex w-full max-w-[380px] gap-3">
          {(game.refs ?? []).map((c, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <div className="aspect-square w-full rounded-[22px] border-4 border-white" style={{ background: css(c) }} />
              <span className="font-display text-2xl">{["١", "٢", "٣"][i]}</span>
            </div>
          ))}
        </div>
        <p className="text-lg">قارنوا هالمربعات مع اللي بالتلفزيون. لو تختلف، صاحب الشاشة يعدّل لين تصير نفسها 👆</p>
        <p className="text-[15px] opacity-70">خلّوا سطوع الجوال على العادي</p>
      </div>
    );
  }
  const amDescriber = !!game.describerId && game.describerId === myId;
  const describer = game.players.find((p) => p.id === game.describerId);
  if (game.phase === "ready" && game.describerId) {
    return <Center mood="think" title={amDescriber ? "دورك توصف! 🗣️" : `${describer?.name ?? ""} بيوصف اللون 🗣️`} body="اللون يطلع بجوال الواصف بس" />;
  }
  if (game.phase === "ready" || game.phase === "show") {
    return <Center mood="wow" title="عيونك على التلفزيون 👀" body="احفظ اللون، يختفي بعد ثواني!" />;
  }
  const myTarget = secret?.kind === "color-target" && secret.round === game.rid ? secret.target : null;
  if (amDescriber && (game.phase === "clue" || game.phase === "pick")) {
    return (
      <div className="anim-in flex flex-1 flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold">أنت الواصف 🗣️</span>
          <span className="rounded-full bg-white px-3 py-1 font-display text-xl">⏱️ {ar(game.secsLeft)}</span>
        </div>
        <div className="h-44 rounded-[24px] border-4 border-white" style={{ background: myTarget ? css(myTarget) : "#f3e6d1" }} />
        {game.phase === "clue" && clueSent !== game.rid ? (
          <>
            <p className="text-center">وصّف اللون بكلمة أو كلمتين بدون أسماء ألوان («حليب بالزعفران»، «لون الكمون»)</p>
            <SendBox
              placeholder="وصفك"
              button="أرسل"
              max={40}
              check={(t) => {
                const w = colorWordIn(t);
                return w ? `«${w}» اسم لون 🙅 وصّفه بشي ثاني` : null;
              }}
              onSend={(text) => {
                setClueSent(game.rid);
                send({ type: "color-clue", from: myId, rid: game.rid, text });
              }}
            />
          </>
        ) : (
          <p className="text-center text-xl">وصفك: «{game.clue ?? "…"}» – ننتظرهم يطلّعونه 👀</p>
        )}
      </div>
    );
  }
  if (game.phase === "clue") {
    return <Center mood="think" title={`${describer?.name ?? ""} يوصف… 🤔`} body="جهّز نفسك تطلّع اللون من وصفه" />;
  }

  if (game.phase === "reveal") {
    const g = game.guesses?.[myId] ?? mine;
    const pts = game.points?.[myId] ?? 0;
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <div className="flex w-full max-w-[360px] gap-3">
          <div className="flex flex-1 flex-col gap-1">
            <div className="h-28 rounded-[20px] border-4 border-white" style={{ background: game.target ? css(game.target) : "#fff" }} />
            <span>اللون الصح</span>
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <div
              className="grid h-28 place-items-center rounded-[20px] border-4 border-white"
              style={g ? { background: css(g) } : { background: "#f3e6d1" }}
            >
              {amDescriber ? "🗣️" : !g && "😴"}
            </div>
            <span>{amDescriber ? "أنت وصفته" : "لونك"}</span>
          </div>
        </div>
        <p className="font-display text-5xl">{ar(round1(pts))} من ١٠</p>
        <p className="text-xl">{amDescriber ? "نقاطك من قرب تخميناتهم 🗣️" : g ? verdict(pts) : "ما لحقت تختار 😅"}</p>
        <p className="opacity-70">مجموعك: {ar(myScore)}</p>
      </div>
    );
  }

  const done = mine !== null || game.submittedIds.includes(myId);
  return (
    <div className="anim-in flex flex-1 flex-col gap-3">
      <div className="flex items-center justify-between text-[15px]">
        <span>
          لون {ar(game.index + 1)} من {ar(game.total)}
        </span>
        <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 5 ? "bg-shemagh text-white" : "bg-white"}`}>
          ⏱️ {ar(game.secsLeft)}
        </span>
      </div>
      {done ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          {mine && <div className="h-28 w-28 rounded-[24px] border-4 border-white" style={{ background: css(mine) }} />}
          <p className="font-display text-3xl">ثبّتت ✅</p>
          <p>
            اختار {ar(game.submittedIds.length)} من {ar(game.players.length)}، ننتظر الباقين…
          </p>
        </div>
      ) : (
        <>
          <p className="text-center font-display text-2xl">{game.clue ? `«${game.clue}»` : "طلّع نفس اللون 🎯"}</p>
          <ColorPicker
            key={game.rid}
            onPick={(c) => {
              setPicked({ rid: game.rid, c });
              sfx.pop();
              send({ type: "color-pick", from: myId, rid: game.rid, ...c });
            }}
          />
        </>
      )}
    </div>
  );
}
