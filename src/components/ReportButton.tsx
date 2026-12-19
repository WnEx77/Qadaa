"use client";

import { useState, useSyncExternalStore } from "react";
import { sendFeedback } from "@/lib/feedback";

/**
 * بلاغ عن سؤال غلط.
 * الزر يفتح نافذة محفوظة برا شاشة اللعبة، عشان ما تنقفل لو انتقلت اللعبة للسؤال اللي بعده.
 */
type Target = { questionId?: string | null; questionText: string; page: string };

let current: Target | null = null;
const listeners = new Set<() => void>();
const setTarget = (t: Target | null) => {
  current = t;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export default function ReportButton({ className = "", ...target }: Target & { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => setTarget(target)}
      className={`rounded-full bg-white/80 px-3 py-1.5 text-sm font-medium hover:bg-white ${className}`}
      title="بلّغ عن غلط بهالسؤال"
    >
      🚩 فيه غلط؟
    </button>
  );
}

/** النافذة: تنحط مرة وحدة بالـ layout */
export function ReportModal() {
  const target = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  if (!target) return null;
  return <ReportForm key={target.questionText} target={target} />;
}

function ReportForm({ target }: { target: Target }) {
  const [msg, setMsg] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "mail">("idle");
  const [mailto, setMailto] = useState("");
  const close = () => setTarget(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg.trim()) return;
    setState("sending");
    const r = await sendFeedback({ kind: "report", message: msg, ...target });
    if (r.ok) setState("done");
    else {
      setMailto(r.mailto);
      setState("mail");
    }
  };

  return (
    <div className="anim-in fixed inset-0 z-50 grid place-items-center bg-coffee/40 p-4" onClick={(e) => e.target === e.currentTarget && close()}>
      <form onSubmit={submit} className="flex w-full max-w-[460px] flex-col gap-3 rounded-[28px] bg-paper p-6 text-coffee shadow-xl">
        {state === "done" ? (
          <>
            <p className="font-display text-3xl">شكراً! 🙏</p>
            <p>وصلنا بلاغك، ودلّول بيراجع السؤال.</p>
            <button type="button" onClick={close} className="h-12 rounded-2xl bg-cardamom font-bold text-white">
              تمام
            </button>
          </>
        ) : state === "mail" ? (
          <>
            <p className="font-display text-2xl">ما قدرنا نرسله من هنا 😕</p>
            <p>أرسله لنا بالإيميل، والكلام جاهز:</p>
            <a href={mailto} className="grid h-12 place-items-center rounded-2xl bg-shemagh font-bold text-white">
              ✉️ افتح الإيميل
            </a>
            <button type="button" onClick={close} className="underline">
              إغلاق
            </button>
          </>
        ) : (
          <>
            <p className="font-display text-3xl">🚩 وش الغلط؟</p>
            <p className="rounded-2xl bg-sand px-4 py-2 text-sm">{target.questionText}</p>
            <textarea
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              maxLength={1000}
              rows={3}
              autoFocus
              placeholder="مثلاً: الجواب الصحيح هو…"
              className="rounded-2xl bg-white p-3 outline-none focus:ring-[3px] focus:ring-coffee"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!msg.trim() || state === "sending"}
                className="h-12 flex-1 rounded-2xl bg-shemagh font-bold text-white disabled:opacity-50"
              >
                {state === "sending" ? "نرسل…" : "أرسل البلاغ"}
              </button>
              <button type="button" onClick={close} className="h-12 rounded-2xl bg-white px-5">
                إلغاء
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
