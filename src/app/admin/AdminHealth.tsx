"use client";

import { notifyError } from "@/components/Dialogs";
import { useCallback, useEffect, useState } from "react";
import { ar } from "@/lib/room";
import { type Category, admin, dateAr } from "./AdminApp";
import { type QItem, QuestionItem } from "./AdminQuestions";

/* ———————— أكثر الأسئلة المُبلّغ عنها ———————— */

type ReportGroup = {
  key: string;
  questionId: string | null;
  text: string;
  total: number;
  fresh: number;
  last: string;
  messages: string[];
  question: QItem | null;
};

export function ReportsTab({ categories, onChange }: { categories: Category[]; onChange: () => void }) {
  const [rows, setRows] = useState<ReportGroup[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);

  const load = useCallback(() => {
    admin<{ rows: ReportGroup[] }>("reports")
      .then((r) => setRows(r.rows))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const shown = rows?.filter((g) => showDone || g.fresh > 0) ?? [];

  return (
    <div className="anim-in flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] opacity-80">البلاغات مجمّعة حسب السؤال، والأكثر بلاغات جديدة فوق. صلّح السؤال وبعدها اضغط «✓ انحلّت».</p>
        <label className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
          اعرض اللي انحلّت
        </label>
      </div>
      {error && <p className="rounded-2xl bg-rose p-3">{error}</p>}
      {rows && shown.length === 0 && <p className="rounded-2xl bg-white p-5 text-center">ما فيه بلاغات جديدة 🎉</p>}
      {shown.map((g) => {
        const badge = (
          <div className="mt-2 flex flex-col gap-1.5 rounded-[14px] bg-rose/40 p-3">
            <span className="font-bold">
              🚩 {ar(g.total)} {g.total === 1 ? "بلاغ" : "بلاغات"}
              {g.fresh > 0 && <span className="text-shemagh"> – {ar(g.fresh)} جديدة</span>}
              <span className="font-normal opacity-70"> – آخرها {dateAr(g.last)}</span>
            </span>
            {g.messages.map((m, i) => (
              <span key={i} className="text-[15px]">
                «{m}»
              </span>
            ))}
            {g.questionId && g.fresh > 0 && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await admin("reports-done", { questionId: g.questionId });
                    load();
                    onChange();
                  } catch (e) {
                    void notifyError(e);
                  }
                }}
                className="self-start rounded-full bg-mint px-4 py-1.5 font-medium"
              >
                ✓ انحلّت
              </button>
            )}
          </div>
        );
        return g.question ? (
          <QuestionItem
            key={g.key}
            q={g.question}
            categories={categories}
            onChanged={() => {
              load();
              onChange();
            }}
          >
            {badge}
          </QuestionItem>
        ) : (
          <div key={g.key} className="rounded-[20px] bg-white p-4">
            <span className="text-lg">{g.text || "سؤال بدون نص"}</span>
            <span className="block text-sm opacity-60">السؤال انحذف أو ما له رقم</span>
            {badge}
          </div>
        );
      })}
    </div>
  );
}

/* ———————— الأسئلة اللي محد يجاوبها صح ———————— */

type HardRow = { question_id: string; answers: number; correct: number; rate: number; question: QItem };

export function HardTab({ categories, onChange }: { categories: Category[]; onChange: () => void }) {
  const [min, setMin] = useState(5);
  const [data, setData] = useState<{ rows: HardRow[]; tracked?: number; totalAnswers?: number; missing?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    admin<{ rows: HardRow[]; tracked?: number; totalAnswers?: number; missing?: boolean }>("hard", { min })
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [min]);
  useEffect(load, [load]);

  if (data?.missing) {
    return <p className="rounded-2xl bg-rose p-4">جدول الإحصائيات مو موجود. شغّل update-phase11.sql في Supabase.</p>;
  }

  return (
    <div className="anim-in flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[720px] text-[15px] opacity-80">
          نسبة اللي جاوبوا صح لكل سؤال، من «الأسرع يكسب» و«تحدي اليوم» و«لوحة التحدي» و«وصّلها». نسبة قريبة من الصفر = السؤال صعب زيادة،
          أو الجواب نفسه غلط. {data?.tracked ? `(${ar(data.tracked)} سؤال انلعب، ${ar(data.totalAnswers ?? 0)} جواب)` : ""}
        </p>
        <label className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5">
          انجاوب على الأقل
          <select value={min} onChange={(e) => setMin(Number(e.target.value))} className="rounded-lg bg-sand px-2 py-1" aria-label="أقل عدد أجوبة">
            {[3, 5, 10, 20].map((n) => (
              <option key={n} value={n}>
                {ar(n)} مرات
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="rounded-2xl bg-rose p-3">{error}</p>}
      {data && data.rows.length === 0 && (
        <p className="rounded-2xl bg-white p-5 text-center">
          ما فيه أسئلة انجاوبت {ar(min)} مرات أو أكثر للحين. الأرقام تبدأ تتجمع مع كل لعبة.
        </p>
      )}
      {data?.rows.map((r) => {
        const pct = Math.round(r.rate * 100);
        return (
          <QuestionItem key={r.question_id} q={r.question} categories={categories} onChanged={() => {
            load();
            onChange();
          }}>
            <div className="mt-2 flex items-center gap-3">
              <div className="h-3 w-[180px] overflow-hidden rounded-full bg-sand">
                <div className={`h-full rounded-full ${pct < 20 ? "bg-shemagh" : pct < 50 ? "bg-saffron" : "bg-cardamom"}`} style={{ width: `${Math.max(pct, 2)}%` }} />
              </div>
              <span className={`font-bold ${pct < 20 ? "text-shemagh" : ""}`}>{ar(pct)}٪ صح</span>
              <span className="text-[15px] opacity-70">
                ({ar(r.correct)} من {ar(r.answers)})
              </span>
            </div>
          </QuestionItem>
        );
      })}
    </div>
  );
}
