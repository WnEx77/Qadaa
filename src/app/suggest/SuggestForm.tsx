"use client";

import { useState } from "react";
import Dallool from "@/components/Dallool";
import Scene from "@/components/Scenes";
import { sendFeedback } from "@/lib/feedback";

const NEW_CAT = { id: "mix", name: "فئة جديدة ✨" };

/** نموذج اقتراح سؤال: يوصل لجدول feedback، أو بالإيميل لو ما ضبط */
export default function SuggestForm({ categories }: { categories: { id: string; name: string }[] }) {
  const CATEGORIES = [...categories, NEW_CAT];
  const [category, setCategory] = useState(CATEGORIES[0].name);
  const [openCats, setOpenCats] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [wrong, setWrong] = useState(["", "", ""]);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "mail">("idle");
  const [mailto, setMailto] = useState("");
  const ready = question.trim().length > 5 && answer.trim().length > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setState("sending");
    const wrongs = wrong.map((w) => w.trim()).filter(Boolean);
    const r = await sendFeedback({
      kind: "suggestion",
      category,
      questionText: question.trim(),
      suggestedAnswer: answer.trim(),
      message: wrongs.length ? `خيارات غلط: ${wrongs.join(" / ")}` : "بدون خيارات غلط",
      name,
      contact,
      page: "suggest",
    });
    if (r.ok) setState("done");
    else {
      setMailto(r.mailto);
      setState("mail");
    }
  };

  const reset = () => {
    setQuestion("");
    setAnswer("");
    setWrong(["", "", ""]);
    setState("idle");
  };

  const input = "h-14 rounded-2xl bg-white px-4 text-lg outline-none focus:ring-[3px] focus:ring-coffee";

  return (
    <main className="mx-auto flex max-w-[720px] flex-col gap-6 px-6 pb-16 pt-4 md:px-8">
      <section className="flex flex-wrap items-center gap-5">
        <Dallool mood={state === "done" ? "wow" : "think"} className="h-[150px] w-[128px]" />
        <div className="flex flex-[1_1_340px] flex-col gap-2">
          <h1 className="font-display text-5xl leading-tight">💡 اقترح سؤال</h1>
          <p className="text-lg leading-relaxed">عندك سؤال يحرّك القعدة؟ اكتبه هنا، ودلّول يراجعه ويضيفه للأسئلة لو عجبه.</p>
        </div>
      </section>

      {state === "done" ? (
        <div className="anim-in flex flex-col items-start gap-3 rounded-[28px] bg-mint p-6">
          <p className="font-display text-3xl">وصلنا! شكراً لك 🙏</p>
          <p>لو انضاف سؤالك بيطلع لكم بالقعدات الجاية.</p>
          <button type="button" onClick={reset} className="rounded-full bg-white px-5 py-2.5 font-bold">
            اقترح سؤال ثاني
          </button>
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
        <form onSubmit={submit} className="flex flex-col gap-4 rounded-[28px] bg-sand p-6">
          <div className="flex flex-col gap-2">
            <span className="font-medium">الفئة</span>
            {/* قائمة مخصصة برسومات الفئات بدل قائمة المتصفح */}
            <button
              type="button"
              aria-expanded={openCats}
              onClick={() => setOpenCats((v) => !v)}
              className={`${input} flex items-center gap-3 text-start`}
            >
              <Scene id={CATEGORIES.find((c) => c.name === category)?.id ?? "mix"} className="h-10 w-16 flex-none rounded-lg" />
              <span className="flex-1 font-medium">{category}</span>
              <span className={`transition ${openCats ? "rotate-180" : ""}`}>▾</span>
            </button>
            {openCats && (
              <div role="listbox" aria-label="الفئة" className="pop-in grid max-h-[360px] grid-cols-2 gap-2 overflow-y-auto rounded-2xl bg-white p-2 sm:grid-cols-3">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="option"
                    aria-selected={c.name === category}
                    onClick={() => {
                      setCategory(c.name);
                      setOpenCats(false);
                    }}
                    className={`flex flex-col gap-1 rounded-xl p-1.5 text-center text-[15px] font-medium transition hover:bg-sand ${c.name === category ? "bg-saffron" : ""}`}
                  >
                    <Scene id={c.id} className="aspect-[16/10] w-full rounded-lg" />
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <label className="flex flex-col gap-2">
            <span className="font-medium">السؤال</span>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="مثلاً: وش أطول نهر في العالم؟"
              className="rounded-2xl bg-white p-4 text-lg outline-none focus:ring-[3px] focus:ring-coffee"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="font-medium">الجواب الصحيح ✅</span>
            <input value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={120} className={input} />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-medium">خيارات غلط (اختياري)</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {wrong.map((w, i) => (
                <input
                  key={i}
                  value={w}
                  aria-label={`خيار غلط ${["١", "٢", "٣"][i]}`}
                  onChange={(e) => setWrong((ws) => ws.map((x, j) => (j === i ? e.target.value : x)))}
                  maxLength={120}
                  placeholder={`❌ خيار غلط ${["١", "٢", "٣"][i]}`}
                  className={input}
                />
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-2">
            <span className="font-medium">اسمك (اختياري، لو تبي نشكرك 😄)</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} className={input} />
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
            disabled={!ready || state === "sending"}
            className="h-16 rounded-[18px] bg-shemagh font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
          >
            {state === "sending" ? "نرسل…" : "أرسل الاقتراح 💡"}
          </button>
        </form>
      )}
    </main>
  );
}
