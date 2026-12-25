"use client";

import { useState } from "react";
import Dallool from "@/components/Dallool";
import { sendFeedback } from "@/lib/feedback";

const FACES = [
  { v: 5, e: "😍", t: "رهيبة" },
  { v: 4, e: "😀", t: "حلوة" },
  { v: 3, e: "🙂", t: "عادية" },
  { v: 2, e: "😐", t: "تحتاج شغل" },
  { v: 1, e: "😕", t: "ما عجبتني" },
];

const GAMES = ["الأسرع يكسب", "لوحة التحدي", "برا السالفة", "ولا كلمة", "توب ١٠", "تلميحة", "وصّلها", "المافيا", "ارسمها", "مين فينا؟", "كمّل المثل", "تحدي اليوم"];

/** رأي التجربة المغلقة: تقييم سريع + وش عجبك + وش نحسّن */
export default function FeedbackForm() {
  const [rating, setRating] = useState<number | null>(null);
  const [games, setGames] = useState<string[]>([]);
  const [liked, setLiked] = useState("");
  const [improve, setImprove] = useState("");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "mail">("idle");
  const [mailto, setMailto] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return;
    setState("sending");
    const face = FACES.find((f) => f.v === rating)!;
    const message = [
      `التقييم: ${face.e} ${rating}/5`,
      games.length ? `جرّبوا: ${games.join("، ")}` : "",
      liked.trim() ? `عجبهم: ${liked.trim()}` : "",
      improve.trim() ? `نحسّن: ${improve.trim()}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    const r = await sendFeedback({ kind: "suggestion", category: "رأي التجربة", message, name, contact, page: "feedback" });
    if (r.ok) setState("done");
    else {
      setMailto(r.mailto);
      setState("mail");
    }
  };

  const box = "rounded-2xl bg-white p-4 text-lg outline-none focus:ring-[3px] focus:ring-coffee";

  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-6 px-6 pb-16 pt-4 md:px-8">
      <section className="flex flex-wrap items-center gap-5">
        <Dallool mood={state === "done" ? "wow" : "happy"} className="h-[150px] w-[128px]" />
        <div className="flex flex-[1_1_340px] flex-col gap-2">
          <h1 className="font-display text-5xl leading-tight">💬 قول رأيك</h1>
          <p className="text-lg leading-relaxed">قعدة للحين نسخة تجريبية 🧪 ورأيكم هو اللي يقول لنا وش نصلّح ووش نضيف. دقيقة وحدة بس!</p>
        </div>
      </section>

      {state === "done" ? (
        <div className="anim-in flex flex-col items-start gap-3 rounded-[28px] bg-mint p-6">
          <p className="font-display text-3xl">وصلنا! شكراً من القلب 🙏</p>
          <p>كل رأي نقراه، ودلّول بيشتغل عليه.</p>
        </div>
      ) : state === "mail" ? (
        <div className="anim-in flex flex-col items-start gap-3 rounded-[28px] bg-rose p-6">
          <p className="font-display text-2xl">ما قدرنا نرسله من هنا 😕</p>
          <p>أرسله لنا بالإيميل، والكلام جاهز:</p>
          <a href={mailto} className="rounded-2xl bg-shemagh px-6 py-3 font-bold text-white">
            ✉️ افتح الإيميل
          </a>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-5 rounded-[28px] bg-sand p-6">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-display text-2xl">وش رأيك بقعدة؟</legend>
            <div className="grid grid-cols-5 gap-2">
              {FACES.map((f) => (
                <button
                  key={f.v}
                  type="button"
                  aria-pressed={rating === f.v}
                  onClick={() => setRating(f.v)}
                  className={`flex flex-col items-center gap-1 rounded-2xl py-3 transition ${rating === f.v ? "scale-105 bg-saffron ring-[3px] ring-coffee" : "bg-white"}`}
                >
                  <span className="text-4xl">{f.e}</span>
                  <span className="text-xs font-medium">{f.t}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-medium">وش لعبتوا؟ (اختياري)</legend>
            <div className="flex flex-wrap gap-2">
              {GAMES.map((g) => {
                const on = games.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setGames((x) => (on ? x.filter((y) => y !== g) : [...x, g]))}
                    className={`rounded-full px-4 py-2 text-[15px] font-medium ${on ? "bg-coffee text-paper" : "bg-white"}`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="flex flex-col gap-2">
            <span className="font-medium">وش أكثر شي عجبكم؟ 😍</span>
            <textarea value={liked} onChange={(e) => setLiked(e.target.value)} maxLength={400} rows={2} className={box} />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-medium">وش نحسّن أو نضيف؟ 🛠️</span>
            <textarea value={improve} onChange={(e) => setImprove(e.target.value)} maxLength={400} rows={2} className={box} />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-medium">اسمك (اختياري)</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              className="h-14 rounded-2xl bg-white px-4 text-lg outline-none focus:ring-[3px] focus:ring-coffee"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-medium">
              وسيلة تواصل (اختياري) <span className="font-normal opacity-70">لو تبينا نرد عليك</span>
            </span>
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              maxLength={120}
              dir="auto"
              placeholder="إيميل، رقم جوال، أو حسابك في إكس أو سناب"
              className="h-14 rounded-2xl bg-white px-4 text-lg outline-none focus:ring-[3px] focus:ring-coffee"
            />
          </label>
          <button
            type="submit"
            disabled={!rating || state === "sending"}
            className="h-16 rounded-[18px] bg-shemagh font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
          >
            {state === "sending" ? "نرسل…" : rating ? "أرسل رأيي 💬" : "اختر وجه أول ☝️"}
          </button>
        </form>
      )}
    </main>
  );
}
