"use client";

import { useEffect, useState } from "react";
import Dallool from "@/components/Dallool";
import { supabase } from "@/lib/room";
import { type Category, type Question, fetchCategories, fetchQuestions, shuffledOptions } from "@/lib/questions";

type Row = Category & { counts: [number, number, number] };

/** صفحة فحص: تتأكد إن بنك الأسئلة متصل، وتعرض عدد الأسئلة لكل فئة */
export default function BankStatus() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sample, setSample] = useState<{ q: Question; options: string[] } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const cats = await fetchCategories();
        const { data, error: e } = await supabase().from("questions").select("category, difficulty").limit(10000);
        if (e) throw e;
        setRows(
          cats.map((c) => {
            const counts: [number, number, number] = [0, 0, 0];
            for (const q of data ?? []) if (q.category === c.id) counts[(q.difficulty as number) - 1]++;
            return { ...c, counts };
          }),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  const tryOne = async (category: string) => {
    const [q] = await fetchQuestions(category, 1);
    if (q) setSample({ q, options: shuffledOptions(q) });
  };

  const total = rows?.reduce((s, r) => s + r.counts[0] + r.counts[1] + r.counts[2], 0) ?? 0;

  return (
    <main className="mx-auto flex max-w-[900px] flex-col gap-6 px-6 py-8">
      <div className="flex items-center gap-4">
        <Dallool mood={error ? "sad" : rows ? "happy" : "think"} className="h-[118px] w-[100px]" />
        <div>
          <h1 className="font-display text-4xl">بنك الأسئلة</h1>
          <p>{error ? "ما قدرنا نوصل لقاعدة البيانات." : rows ? `${total} سؤال في ${rows.length} فئات` : "نحمّل…"}</p>
        </div>
      </div>

      {error && (
        <p className="rounded-2xl bg-rose p-4 leading-relaxed">
          تأكد إنك شغّلت ملف <code dir="ltr">supabase/setup.sql</code> في Supabase. الخطأ: <span dir="ltr">{error}</span>
        </p>
      )}

      {rows && (
        <div className="overflow-x-auto rounded-3xl bg-white">
          <table className="w-full text-start">
            <thead>
              <tr className="bg-sand text-sm">
                <th className="p-3 text-start">الفئة</th>
                <th className="p-3">سهل</th>
                <th className="p-3">متوسط</th>
                <th className="p-3">صعب</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-sand">
                  <td className="p-3 font-medium">
                    {r.emoji} {r.name}
                  </td>
                  {r.counts.map((n, i) => (
                    <td key={i} className="p-3 text-center">
                      {n}
                    </td>
                  ))}
                  <td className="p-3 text-center">
                    <button type="button" onClick={() => tryOne(r.id)} className="rounded-full bg-saffron px-3 py-1 text-sm">
                      جرّب سؤال
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sample && (
        <div className="flex flex-col gap-3 rounded-3xl bg-mint p-5">
          <p className="font-display text-2xl">{sample.q.question}</p>
          <div className="grid grid-cols-2 gap-2">
            {sample.options.map((o) => (
              <span
                key={o}
                className={`rounded-2xl px-4 py-2 ${o === sample.q.answer ? "bg-cardamom text-white" : "bg-white"}`}
              >
                {o}
              </span>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
