"use client";

import { useEffect, useRef, useState } from "react";

/**
 * مقطع قصير ينعاد بدون صوت: رحلة القعدة من أولها لآخرها على تلفزيون وجوالين.
 * ١٤ ثانية: الشاشة تفتح بكود ← الجوالات تدخل ← سؤال ← يجاوبون ← الكشف ← البطل.
 * يوقف لما يطلع من الشاشة أو تتسكر الصفحة، ويحترم «تقليل الحركة».
 */
const TICK = 100; // كل خطوة ١٠٠ ملّي ثانية
const LOOP = 140; // ١٤ ثانية

const STEPS = [
  { from: 0, text: "افتحوا قعدة على التلفزيون" },
  { from: 22, text: "كل واحد يدخل الكود من جواله" },
  { from: 50, text: "السؤال على الشاشة، والجواب بالجوال" },
  { from: 88, text: "دلّول يكشف الصح ويحسب النقاط" },
  { from: 112, text: "وآخر شي: مين بطل القعدة؟ 🏆" },
];

const CODE = ["٢", "١", "٢", "٨"];
const OPTIONS = [
  { mark: "🐪", text: "سيول", cls: "bg-saffron" },
  { mark: "🌴", text: "طوكيو", cls: "bg-cardamom text-white" },
  { mark: "☕", text: "بكين", cls: "bg-shemagh text-white" },
  { mark: "🌙", text: "بانكوك", cls: "bg-coffee text-white" },
];
const PLAYERS = [
  { emoji: "😎", name: "بو فهد", tapAt: 68, pts: "٩٢٠", total: "٩٢٠", place: "🥇 الأول!" },
  { emoji: "🤓", name: "نوره", tapAt: 76, pts: "٧٤٠", total: "٧٤٠", place: "🥈 الثاني" },
];

export default function HowDemo() {
  const [t, setT] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.2 });
    if (box.current) io.observe(box.current);
    const id = setInterval(() => {
      if (!visible || document.hidden) return;
      setT((v) => (v + 1) % LOOP);
    }, TICK);
    return () => {
      clearInterval(id);
      io.disconnect();
    };
  }, []);

  const step = STEPS.reduce((acc, s, i) => (t >= s.from ? i : acc), 0);
  const scene = t < 22 ? "lobby" : t < 50 ? "join" : t < 88 ? "question" : t < 112 ? "reveal" : "winner";
  // الكود ينكتب حرف حرف في الجوالات
  const typed = Math.max(0, Math.min(4, Math.floor((t - 26) / 4)));
  const joined = (i: number) => t >= 44 + i * 3;
  const timer = Math.min(10, Math.max(0, 10 - Math.floor((t - 54) / 5)));

  return (
    <div ref={box} className="flex w-full flex-col items-center gap-5">
      <div className="flex w-full flex-wrap items-end justify-center gap-6" aria-hidden="true">
        {/* التلفزيون */}
        <div className="flex w-full max-w-[560px] flex-col items-center">
          <div className="w-full rounded-[24px] bg-coffee p-3 shadow-xl">
            <div className="relative flex min-h-[250px] flex-col sm:aspect-[16/9] sm:min-h-0 justify-center gap-3 overflow-hidden rounded-[16px] bg-paper p-4">
              {scene === "lobby" || scene === "join" ? (
                <div key="lobby" className="anim-in flex flex-col items-center gap-2 text-center">
                  <div className="flex items-center gap-4">
                    <FakeQr />
                    <div className="flex flex-col items-center">
                      <span className="text-[12px] font-bold opacity-70">كود الغرفة</span>
                      <span className="font-display text-4xl leading-none text-shemagh md:text-5xl">٢١٢٨</span>
                    </div>
                  </div>
                  <span className="font-display text-lg md:text-xl">ادخلوا من جوالاتكم 📱</span>
                  <div className="flex h-12 items-end gap-3">
                    {PLAYERS.map((p, i) =>
                      joined(i) ? (
                        <span key={p.name} className="drop-in flex flex-col items-center text-[11px] font-bold">
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-xl shadow">{p.emoji}</span>
                          {p.name}
                        </span>
                      ) : null,
                    )}
                  </div>
                </div>
              ) : scene === "question" || scene === "reveal" ? (
                <div key="q" className="anim-in flex flex-col gap-3">
                  <div className="flex items-center justify-between text-[13px] font-bold">
                    <span>⚡ الأسرع يكسب</span>
                    <span className="rounded-full bg-coffee px-2.5 py-0.5 text-paper">
                      {scene === "reveal" ? "✅" : `⏱️ ${timer.toLocaleString("ar-SA")}`}
                    </span>
                  </div>
                  <div className="text-center font-display text-2xl md:text-3xl">وش عاصمة اليابان؟</div>
                  <div className="grid grid-cols-2 gap-2 text-[15px] font-bold">
                    {OPTIONS.map((o, i) => {
                      const right = i === 1;
                      const faded = scene === "reveal" && !right;
                      return (
                        <span
                          key={o.text}
                          className={`flex items-center gap-1 rounded-[12px] px-3 py-2 transition duration-500 ${o.cls} ${faded ? "[filter:grayscale(1)_opacity(0.35)]" : ""} ${scene === "reveal" && right ? "scale-105 ring-4 ring-coffee/30" : ""}`}
                        >
                          {o.mark} {o.text}
                          {scene === "reveal" && right && <span className="ms-auto">😎🤓 ✅</span>}
                        </span>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 text-[12px] font-bold">
                    جاوبوا:
                    {PLAYERS.map((p) => (
                      <span key={p.name} className={`text-lg transition ${t >= p.tapAt ? "" : "opacity-25 grayscale"}`}>
                        {p.emoji}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div key="win" className="anim-in flex flex-col items-center gap-2 text-center">
                  <span className="font-display text-2xl md:text-3xl">🏆 بو فهد</span>
                  <span className="text-[13px] opacity-80">ملك القعدة 👑</span>
                  <div className="flex items-end gap-2">
                    {[PLAYERS[1], PLAYERS[0]].map((p, i) => (
                      <div key={p.name} className="flex w-20 flex-col items-center gap-1">
                        <span className="text-xl">{p.emoji}</span>
                        <div className={`rise flex w-full justify-center rounded-t-[10px] pt-1 text-lg ${i ? "h-16 bg-saffron" : "h-11 bg-mint"}`}>
                          {i ? "🥇" : "🥈"}
                        </div>
                      </div>
                    ))}
                  </div>
                  <Confetti />
                </div>
              )}
            </div>
          </div>
          <div className="h-4 w-24 bg-coffee/80" />
          <div className="h-2 w-44 rounded-full bg-coffee/80" />
        </div>

        {/* الجوالين */}
        {PLAYERS.map((p, i) => {
          const tapped = t >= p.tapAt;
          return (
            <div key={p.name} className={`flex w-[136px] flex-col rounded-[26px] bg-coffee p-2 shadow-lg ${i ? "rotate-3" : "-rotate-3"}`}>
              <div
                className={`flex h-[220px] flex-col items-center justify-center gap-1.5 overflow-hidden rounded-[20px] px-2 py-3 text-center transition-colors duration-500 ${scene === "reveal" ? "bg-mint" : "bg-paper"}`}
              >
                {scene === "lobby" ? (
                  <span key="l" className="anim-in text-[13px] font-bold opacity-70">
                    📷 امسح الباركود
                    <br />
                    أو اكتب الكود
                  </span>
                ) : scene === "join" ? (
                  joined(i) ? (
                    <div key="in" className="pop-in flex flex-col items-center gap-1">
                      <span className="text-3xl">{p.emoji}</span>
                      <span className="text-[13px] font-bold">{p.name}</span>
                      <span className="font-display text-lg">أنت داخل! ✅</span>
                    </div>
                  ) : (
                    <div key="code" className="flex w-full flex-col items-center gap-2">
                      <span className="text-[11px] font-bold">كود الغرفة</span>
                      <div className="flex gap-1" dir="ltr">
                        {[3, 2, 1, 0].map((k) => (
                          <span key={k} className="grid h-8 w-6 place-items-center rounded-md bg-white font-display text-lg text-shemagh">
                            {typed > 3 - k ? CODE[3 - k] : ""}
                          </span>
                        ))}
                      </div>
                      <span className={`rounded-[10px] px-3 py-1 text-[12px] font-bold text-white transition ${typed === 4 ? "scale-110 bg-shemagh" : "bg-shemagh/40"}`}>
                        يلا ندخل 🎲
                      </span>
                    </div>
                  )
                ) : scene === "question" ? (
                  tapped ? (
                    <div key="done" className="pop-in flex flex-col items-center gap-1">
                      <span className="font-display text-lg">تم! ✅</span>
                      <span className="text-[11px] opacity-70">اخترت</span>
                      <span className="rounded-[10px] bg-cardamom px-2 py-1 text-[13px] font-bold text-white">🌴 طوكيو</span>
                    </div>
                  ) : (
                    <div key="opts" className="grid w-full grid-cols-2 gap-1.5">
                      {OPTIONS.map((o, k) => (
                        <span
                          key={o.text}
                          className={`flex aspect-square flex-col items-center justify-center rounded-[10px] text-[11px] font-bold transition ${o.cls} ${k === 1 && t >= p.tapAt - 3 ? "scale-90 ring-4 ring-coffee/40" : ""}`}
                        >
                          <span className="text-lg">{o.mark}</span>
                          {o.text}
                        </span>
                      ))}
                    </div>
                  )
                ) : scene === "reveal" ? (
                  <div key="r" className="pop-in flex flex-col items-center gap-1">
                    <span className="text-3xl">🎉</span>
                    <span className="font-display text-xl">صح!</span>
                    <bdi dir="ltr" className="font-display text-2xl text-cardamom">
                      +{p.pts}
                    </bdi>
                  </div>
                ) : (
                  <div key="w" className="pop-in flex flex-col items-center gap-1">
                    <span className="text-3xl">{p.emoji}</span>
                    <span className="font-display text-lg">{p.place}</span>
                    <span className="text-[12px] opacity-75">نقاطك {p.total}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* الخطوة الحالية + نقاط التقدم */}
      <div className="flex flex-col items-center gap-2" aria-live="off">
        <p key={step} className="anim-in text-center font-display text-2xl md:text-3xl">
          {(step + 1).toLocaleString("ar-SA")}. {STEPS[step].text}
        </p>
        <div className="flex gap-2">
          {STEPS.map((s, i) => (
            <span key={s.from} className={`h-2.5 rounded-full transition-all duration-500 ${i === step ? "w-8 bg-shemagh" : "w-2.5 bg-coffee/25"}`} />
          ))}
        </div>
      </div>
      {/* لقارئ الشاشة: الخطوات كلها مرة وحدة */}
      <ol className="sr-only">
        {STEPS.map((s) => (
          <li key={s.from}>{s.text}</li>
        ))}
      </ol>
    </div>
  );
}

/** باركود شكلي (مو حقيقي) للمقطع */
function FakeQr() {
  const cells = "1110111101010110111010001001011101101110100011111010101".split("");
  return (
    <div className="grid h-16 w-16 grid-cols-8 gap-[1px] rounded-md bg-white p-1 md:h-20 md:w-20">
      {cells.slice(0, 56).map((c, i) => (
        <span key={i} className={c === "1" ? "bg-coffee" : ""} />
      ))}
    </div>
  );
}

/** قصاصات ملونة بسيطة تطيح (CSS بس) */
function Confetti() {
  const bits = ["#d62839", "#ffc93c", "#3fa34d", "#d62839", "#ffc93c", "#3fa34d", "#3b2418", "#ffc93c"];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {bits.map((c, i) => (
        <span
          key={i}
          className="fall absolute top-0 h-2.5 w-1.5 rounded-sm"
          style={{ background: c, left: `${8 + i * 11}%`, animationDelay: `${(i % 4) * 0.15}s` }}
        />
      ))}
    </div>
  );
}
