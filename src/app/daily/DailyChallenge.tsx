"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { track } from "@vercel/analytics";
import Dallool from "@/components/Dallool";
import ReportButton from "@/components/ReportButton";
import QuestionImage from "@/components/QuestionImage";
import { SupportButton } from "@/components/SupportButton";
import {
  DAILY_COUNT,
  type DailyItem,
  type DailyResult,
  MARK_EMOJI,
  type Mark,
  dateLabel,
  daysLabel,
  clearProgress,
  loadDaily,
  loadProgress,
  msUntilNext,
  saveProgress,
  saveResult,
  savedResults,
  streak,
  todayKey,
} from "@/lib/daily";
import { ar } from "@/lib/room";
import { recordAnswers } from "@/lib/stats";

const DURATION_MS = 20_000;
const FEEDBACK_MS = 1_800;

const OPTIONS = [
  { mark: "🐪", cls: "bg-saffron text-coffee" },
  { mark: "🌴", cls: "bg-cardamom text-white" },
  { mark: "☕", cls: "bg-shemagh text-white" },
  { mark: "🌙", cls: "bg-coffee text-paper" },
];

type Phase = "loading" | "error" | "intro" | "question" | "feedback" | "done";

export default function DailyChallenge() {
  use(browser("تحدي اليوم يعتمد على تاريخ جهازك ونتايجك محفوظة فيه."));
  const [key] = useState(() => todayKey());
  const [items, setItems] = useState<DailyItem[] | null>(null);
  const [result, setResult] = useState<DailyResult | null>(() => savedResults()[todayKey()] ?? null);
  const [phase, setPhase] = useState<Phase>(() => (savedResults()[todayKey()] ? "done" : "loading"));
  // لو حدّث الصفحة بنص المحاولة نكمّل من وين وقف، والسؤال اللي كان مفتوح ينحسب «خلص الوقت»
  const [resumed] = useState(() => {
    if (savedResults()[todayKey()]) return null;
    const p = loadProgress(todayKey());
    if (!p) return null;
    const marks = [...p.marks];
    const picks = [...p.picks];
    if (p.open !== null && p.open === marks.length) {
      marks.push("t");
      picks.push(null);
    }
    return { marks, picks, score: p.score };
  });
  const [index, setIndex] = useState(resumed?.marks.length ?? 0);
  const [marks, setMarks] = useState<Mark[]>(resumed?.marks ?? []);
  const [picks, setPicks] = useState<(string | null)[]>(resumed?.picks ?? []);
  const [score, setScore] = useState(resumed?.score ?? 0);
  const [lastPts, setLastPts] = useState(0);
  const [remaining, setRemaining] = useState(DURATION_MS);
  const startedAt = useRef(0);
  const answered = useRef(-1);

  useEffect(() => {
    loadDaily(key)
      .then((list) => {
        setItems(list);
        // حدّث الصفحة على آخر سؤال: كل الأسئلة انحسبت، فنقفل المحاولة على طول
        if (resumed && resumed.marks.length >= list.length) {
          const r: DailyResult = resumed;
          saveResult(key, r);
          clearProgress();
          setResult(r);
          setPhase("done");
          return;
        }
        setPhase((p) => (p === "loading" ? "intro" : p));
      })
      .catch(() => setPhase((p) => (p === "loading" ? "error" : p)));
  }, [key, resumed]);

  const item = items?.[index];

  const answer = useCallback(
    (choice: string | null) => {
      if (!item || answered.current === index) return;
      answered.current = index;
      const elapsed = Math.min((Date.now() - startedAt.current) / DURATION_MS, 1);
      const correct = choice === item.answer;
      const pts = correct ? Math.round(1000 - 500 * elapsed) : 0;
      const mark: Mark = choice === null ? "t" : correct ? "c" : "w";
      navigator.vibrate?.(correct ? 40 : [30, 60, 30]);
      setLastPts(pts);
      setScore((s) => s + pts);
      setMarks((m) => [...m, mark]);
      setPicks((p) => [...p, choice]);
      setPhase("feedback");
    },
    [item, index],
  );

  // المؤقت
  useEffect(() => {
    if (phase !== "question") return;
    const t = setInterval(() => {
      const left = DURATION_MS - (Date.now() - startedAt.current);
      setRemaining(Math.max(0, left));
      if (left <= 0) answer(null);
    }, 200);
    return () => clearInterval(t);
  }, [phase, answer]);

  // كل خطوة تنحفظ: لو انفتح سؤال وحدّث الصفحة، ينحسب عليه
  useEffect(() => {
    if (phase !== "question" && phase !== "feedback") return;
    saveProgress({ date: key, score, marks, picks, open: phase === "question" ? index : null });
  }, [phase, index, key, score, marks, picks]);

  const finishAll = useCallback(() => {
    const r: DailyResult = { score, marks, picks };
    saveResult(key, r);
    clearProgress();
    recordAnswers((items ?? []).map((q, i) => ({ id: q.id, answers: 1, correct: marks[i] === "c" ? 1 : 0 })));
    track("daily_done", { correct: marks.filter((m) => m === "c").length });
    setResult(r);
    setPhase("done");
  }, [score, marks, picks, key, items]);

  // بعد ما يبين الجواب، نروح للي بعده
  useEffect(() => {
    if (phase !== "feedback") return;
    const t = setTimeout(() => {
      if (index + 1 >= (items?.length ?? DAILY_COUNT)) {
        finishAll();
      } else {
        setIndex((i) => i + 1);
        startedAt.current = Date.now();
        setRemaining(DURATION_MS);
        setPhase("question");
      }
    }, FEEDBACK_MS);
    return () => clearTimeout(t);
  }, [phase, index, items, finishAll]);

  const start = () => {
    startedAt.current = Date.now();
    setRemaining(DURATION_MS);
    setPhase("question");
  };

  if (phase === "loading") {
    return <Middle mood="think" title="دلّول يجهّز أسئلة اليوم…" />;
  }
  if (phase === "error") {
    return (
      <Middle mood="sad" title="ما قدرنا نجيب أسئلة اليوم 😕" body="تأكد من النت وحدّث الصفحة.">
        <button type="button" onClick={() => location.reload()} className="rounded-2xl bg-white px-6 py-3 font-bold">
          جرّب مرة ثانية
        </button>
      </Middle>
    );
  }

  if (phase === "intro") {
    const s = streak(key);
    return (
      <Middle mood="happy" title={`تحدي اليوم – ${dateLabel(key)}`} body="١٠ أسئلة، نفسها للكل اليوم. ٢٠ ثانية لكل سؤال، وكل ما جاوبت أسرع نقاطك أكثر.">
        {s > 0 && <span className="rounded-full bg-white px-4 py-2 font-medium">🔥 سلسلتك {daysLabel(s)}، لا تقطعها!</span>}
        <button
          type="button"
          onClick={start}
          className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
        >
          {index > 0 ? `كمّل من السؤال ${ar(index + 1)} ⏱️` : "يلا نبدأ ⏱️"}
        </button>
        <span className="text-sm">
          {index > 0
            ? "رجعت بنص المحاولة: السؤال اللي كان مفتوح انحسب ⬜"
            : "عندك محاولة وحدة بس اليوم 😉"}
        </span>
      </Middle>
    );
  }

  if (phase === "done" && result) {
    return <DoneView dateKey={key} result={result} items={items} />;
  }

  if (!item) return null;
  const secs = Math.ceil(remaining / 1000);
  const feedback = phase === "feedback";
  const myPick = feedback ? picks[index] : null;

  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col gap-5 px-5 py-6">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-white px-4 py-1.5 text-sm font-medium">
          {item.category} – {ar(index + 1)} من {ar(items!.length)}
        </span>
        <span className="font-display text-2xl">⭐ {ar(score)}</span>
      </div>
      <div className="flex gap-1.5">
        {Array.from({ length: items!.length }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 flex-1 rounded-full ${i < marks.length ? (marks[i] === "c" ? "bg-cardamom" : marks[i] === "w" ? "bg-shemagh" : "bg-coffee/30") : i === index ? "bg-saffron" : "bg-coffee/10"}`}
          />
        ))}
      </div>

      <div className="flex items-center gap-4">
        {feedback ? (
          <Dallool mood={marks[index] === "c" ? "wow" : "sad"} className="h-[92px] w-[78px] shrink-0" />
        ) : (
          <span
            className={`flex shrink-0 items-center gap-1 rounded-[18px] px-4 py-2 text-white ${secs <= 5 ? "bg-shemagh" : "bg-coffee"}`}
          >
            <span className="text-xl">⏱️</span>
            <span className="font-display text-4xl leading-none">{ar(secs)}</span>
          </span>
        )}
        <h1 className="font-display text-3xl leading-snug md:text-4xl">{item.question}</h1>
      </div>

      {item.image && (
        <div className="flex justify-center">
          <QuestionImage src={item.image} className="max-h-[32vh]" />
        </div>
      )}

      <div className="flex flex-col gap-3">
        {item.options.map((o, i) => {
          const st = OPTIONS[i % OPTIONS.length];
          const isAnswer = feedback && o === item.answer;
          const isWrongPick = feedback && o === myPick && o !== item.answer;
          return (
            <button
              key={o}
              type="button"
              disabled={feedback}
              onClick={() => answer(o)}
              className={`flex min-h-[68px] items-center gap-3 rounded-[22px] px-5 text-start transition ${st.cls} ${feedback && !isAnswer && !isWrongPick ? "opacity-30" : ""} ${isAnswer ? "scale-[1.02] ring-4 ring-coffee" : ""} ${isWrongPick ? "line-through" : ""}`}
            >
              <span className="text-3xl">{st.mark}</span>
              <span className="font-display text-2xl">{o}</span>
              {isAnswer && <span className="ms-auto text-2xl">✅</span>}
              {isWrongPick && <span className="ms-auto text-2xl">❌</span>}
            </button>
          );
        })}
      </div>

      {feedback && (
        <p className="text-center font-display text-3xl">
          {marks[index] === "c" ? `صح! +${ar(lastPts)} 🔥` : marks[index] === "t" ? "خلص الوقت ⏰" : "قريبة… بس لا 😅"}
        </p>
      )}
    </main>
  );
}

function DoneView({ dateKey, result, items }: { dateKey: string; result: DailyResult; items: DailyItem[] | null }) {
  const [left, setLeft] = useState(() => msUntilNext());
  const [copied, setCopied] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const correct = result.marks.filter((m) => m === "c").length;
  const s = streak(dateKey);

  useEffect(() => {
    const t = setInterval(() => setLeft(msUntilNext()), 1000);
    return () => clearInterval(t);
  }, []);

  const h = Math.floor(left / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const sec = Math.floor((left % 60_000) / 1000);
  const pad = (n: number) => ar(n).padStart(2, "٠");

  const shareText = [
    "☕ قعدة – تحدي اليوم",
    `${dateLabel(dateKey)} – ${ar(correct)}/${ar(result.marks.length)} – ⭐ ${ar(result.score)}`,
    result.marks.map((x) => MARK_EMOJI[x]).join(""),
    ...(s > 1 ? [`🔥 سلسلة ${daysLabel(s)}`] : []),
    `${location.origin}/daily`,
  ].join("\n");

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ text: shareText });
      else {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
      }
    } catch {
      /* ألغى المشاركة */
    }
  };

  const title =
    correct === 10 ? "عشرة من عشرة! أسطورة 🏆" : correct >= 8 ? "كفو والله! 🔥" : correct >= 5 ? "ما قصّرت 👏" : "بكرة أحسن إن شاء الله 💪";

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center gap-5 px-5 py-8 text-center">
      <Dallool mood={correct >= 5 ? "wow" : "sad"} className="h-[190px] w-[160px]" />
      <h1 className="font-display text-4xl">{title}</h1>
      <div className="flex w-full flex-col items-center gap-3 rounded-[30px] bg-white p-6">
        <span className="text-lg">تحدي اليوم – {dateLabel(dateKey)}</span>
        <span className="font-display text-6xl leading-none">
          {ar(correct)}/{ar(result.marks.length)}
        </span>
        <span className="text-[34px] tracking-[2px]">{result.marks.map((x) => MARK_EMOJI[x]).join("")}</span>
        <div className="flex flex-wrap justify-center gap-2">
          <span className="rounded-full bg-sand px-4 py-1.5 font-bold">⭐ {ar(result.score)} نقطة</span>
          {s > 1 && <span className="rounded-full bg-sand px-4 py-1.5 font-bold">🔥 سلسلة {daysLabel(s)}</span>}
        </div>
      </div>

      <button
        type="button"
        onClick={share}
        className="h-16 w-full rounded-[18px] bg-cardamom font-display text-3xl text-white shadow-[0_6px_0_#2C7A37]"
      >
        {copied ? "انتسخت ✅ الصقها بالقروب" : "📤 شارك نتيجتك"}
      </button>

      <p className="text-lg">
        التحدي الجاي بعد{" "}
        <span dir="ltr" className="font-display text-2xl">
          {pad(h)}:{pad(m)}:{pad(sec)}
        </span>
      </p>

      {items && (
        <div className="w-full">
          <button type="button" onClick={() => setShowReview((v) => !v)}>
            {showReview ? "خبّ الأجوبة" : "👀 شوف الأجوبة الصحيحة"}
          </button>
          {showReview && (
            <ol className="mt-4 flex flex-col gap-2 text-start">
              {items.map((it, i) => (
                <li key={it.id} className="rounded-2xl bg-white px-4 py-3">
                  <span className="me-2">{MARK_EMOJI[result.marks[i] ?? "t"]}</span>
                  <span className="font-medium">{it.question}</span>
                  <span className="mt-1 block text-cardamom">✅ {it.answer}</span>
                  {result.picks[i] && result.picks[i] !== it.answer && (
                    <span className="block text-shemagh line-through">{result.picks[i]}</span>
                  )}
                  <ReportButton questionId={it.id} questionText={it.question} page="daily" className="mt-2 bg-sand" />
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/host" className="rounded-full bg-shemagh px-5 py-2.5 font-medium text-white">
          🎲 العب لعبة جديدة
        </Link>
        <SupportButton />
      </div>
    </main>
  );
}

function Middle({
  mood,
  title,
  body,
  children,
}: {
  mood: "happy" | "wow" | "think" | "sad";
  title: string;
  body?: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col items-center justify-center gap-4 px-5 py-10 text-center">
      <Dallool mood={mood} className="h-[220px] w-[186px]" />
      <h1 className="font-display text-4xl leading-snug">{title}</h1>
      {body && <p className="text-lg leading-relaxed">{body}</p>}
      {children}
    </main>
  );
}
