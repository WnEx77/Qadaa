"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Dallool from "@/components/Dallool";
import QuestionImage from "@/components/QuestionImage";
import { OPTION_STYLES } from "@/app/host/FastestHost";
import { FastestPlayer } from "@/app/join/PlayerViews";
import type { FastestState } from "@/lib/room";

export type PreviewQ = {
  question: string;
  answer: string;
  wrongs: string[];
  image_url: string | null;
  category: string;
};

type Phase = "read" | "question" | "reveal";
const PHASES: { id: Phase; label: string }[] = [
  { id: "read", label: "١. السؤال لحاله" },
  { id: "question", label: "٢. مع الخيارات" },
  { id: "reveal", label: "٣. الجواب" },
];
const TV_W = 1280;
const TV_H = 720;

/**
 * معاينة السؤال قبل ما ينحفظ أو ينفعل: كيف يطلع على التلفزيون والجوال في «الأسرع يكسب».
 * الترتيب هنا ثابت، وفي اللعبة الخيارات تتلخبط
 */
export default function QuestionPreview({ q, onClose }: { q: PreviewQ; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("question");
  const [tvW, setTvW] = useState(720);
  const options = [q.answer, ...q.wrongs].filter(Boolean);
  // مكان الجواب الصح يتغير مع السؤال عشان المعاينة ما تكون دايماً الأول
  const shift = q.question.length % Math.max(1, options.length);
  const shown = options.map((_, i) => options[(i + shift) % options.length]);
  const correct = shown.indexOf(q.answer);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const state: FastestState = {
    kind: "fastest",
    phase,
    countdown: 0,
    index: 0,
    total: 10,
    questionId: "preview",
    category: q.category,
    question: q.question,
    options: shown,
    durationMs: 20000,
    answeredIds: [],
    correctIndex: phase === "reveal" ? correct : null,
    roundPoints: {},
    scores: {},
  };
  const scale = tvW / TV_W;

  // بوابة على body: الصفحات فيها حركة انتقال (transform) تخرب fixed
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="معاينة السؤال" className="fixed inset-0 z-50 overflow-y-auto bg-coffee/70 p-4" onClick={onClose}>
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 rounded-[28px] bg-paper p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="me-auto font-display text-3xl">👀 معاينة السؤال</h2>
          {PHASES.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={phase === p.id}
              onClick={() => setPhase(p.id)}
              className={`rounded-full px-4 py-2 ${phase === p.id ? "bg-coffee text-paper" : "bg-white"}`}
            >
              {p.label}
            </button>
          ))}
          <button type="button" onClick={onClose} aria-label="سكّر المعاينة" className="grid h-10 w-10 place-items-center rounded-full bg-white text-xl">
            ✕
          </button>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
          <figure className="flex flex-col gap-2">
            <figcaption className="font-medium">📺 التلفزيون</figcaption>
            <div
              className="relative w-full overflow-hidden rounded-[18px] border-8 border-coffee bg-paper"
              style={{ height: TV_H * scale }}
              ref={(el) => {
                const w = el?.clientWidth ?? 0;
                if (w && Math.abs(w - tvW) > 2) setTvW(w);
              }}
            >
              <div className="absolute top-0 origin-top-right" style={{ width: TV_W, height: TV_H, transform: `scale(${scale})`, right: 0 }}>
                <div className="shemagh h-3.5" />
                <div className="flex h-[calc(100%-14px)] flex-col gap-5 px-10 py-6">
                  <div className="flex items-center justify-center gap-6">
                    {phase === "question" ? (
                      <span className="flex rotate-2 items-center gap-2 rounded-[20px] bg-coffee px-5 py-2 text-white">
                        <span className="text-3xl">⏱️</span>
                        <span className="font-display text-5xl leading-none">٢٠</span>
                      </span>
                    ) : (
                      <Dallool mood={phase === "read" ? "think" : "wow"} className="h-[96px] w-[82px]" />
                    )}
                    <h1 className={`font-display leading-snug ${phase === "read" ? "text-[80px]" : "text-[64px]"}`}>{q.question || "…"}</h1>
                  </div>
                  {q.image_url && (
                    <div className="flex justify-center">
                      <QuestionImage src={q.image_url} className={phase === "read" ? "max-h-[288px]" : "max-h-[187px]"} />
                    </div>
                  )}
                  {phase === "read" ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-4">
                      <span className="text-2xl">اقرأوا السؤال… الخيارات جاية 👀</span>
                      <div className="h-4 w-[420px] overflow-hidden rounded-full bg-coffee/10">
                        <div className="h-full w-2/3 rounded-full bg-saffron" />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      {shown.map((o, i) => {
                        const st = OPTION_STYLES[i];
                        const isCorrect = phase === "reveal" && i === correct;
                        return (
                          <div
                            key={i}
                            className={`flex min-h-[92px] items-center gap-4 rounded-[26px] px-7 ${st.cls} ${phase === "reveal" && !isCorrect ? "opacity-30" : ""} ${isCorrect ? "scale-[1.03] ring-8 ring-coffee/30" : ""}`}
                          >
                            <span className="text-5xl">{st.mark}</span>
                            <span className="font-display text-4xl">{o}</span>
                            {isCorrect && <span className="ms-auto text-4xl">✅</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </figure>
          <figure className="flex flex-col gap-2">
            <figcaption className="font-medium">📱 الجوال</figcaption>
            <div className="mx-auto flex h-[560px] w-[280px] flex-col gap-3 overflow-hidden rounded-[36px] border-[10px] border-coffee bg-paper p-3">
              {phase === "reveal" ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
                  <Dallool mood="wow" className="h-[150px] w-[128px]" />
                  <p className="font-display text-3xl">صح عليك! 🔥</p>
                  <p>
                    الجواب: {OPTION_STYLES[correct]?.mark} {q.answer}
                  </p>
                </div>
              ) : (
                <FastestPlayer game={state} myId="preview" send={() => {}} />
              )}
            </div>
          </figure>
        </div>
        <p className="text-sm opacity-70">
          في اللعبة الخيارات تتلخبط كل مرة. الصورة تطلع على التلفزيون بس، والجوال يشوف الخيارات. السؤال الطويل يصغر خطه لحاله على الشاشة.
        </p>
      </div>
    </div>,
    document.body,
  );
}
