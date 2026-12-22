"use client";

import { ask, notifyError } from "@/components/Dialogs";
import { useCallback, useEffect, useState } from "react";
import { ar } from "@/lib/room";
import { QUESTION_COLUMNS, validateQuestion } from "@/lib/qvalidate";
import { type Category, admin } from "./AdminApp";
import QuestionPreview, { type PreviewQ } from "./QuestionPreview";

type QRow = {
  id: string;
  category: string;
  difficulty: number;
  question: string;
  answer: string;
  wrong1: string | null;
  wrong2: string | null;
  wrong3: string | null;
  hint: string | null;
  image_url: string | null;
  source: string | null;
  active: boolean;
  created_at: string;
};

const DIFF = ["", "سهل", "متوسط", "صعب"];
const input = "w-full rounded-[14px] bg-white px-4 py-2.5 ring-2 ring-coffee/10 focus:ring-coffee/40 focus:outline-none";

/* ———————— صورة السؤال ———————— */

/** يصغّر الصورة في المتصفح (أطول ضلع ١٦٠٠) ويحولها webp قبل الرفع */
export async function shrink(file: File): Promise<{ data: string; type: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
  const out = blob && blob.type === "image/webp" ? blob : await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!out) throw new Error("ما قدرت أقرأ الصورة");
  const bytes = new Uint8Array(await out.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { data: btoa(bin), type: out.type };
}

function ImageField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="flex flex-col gap-2 rounded-[16px] bg-paper p-3">
      <span className="font-medium">🖼️ صورة السؤال (اختياري)</span>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="صورة السؤال" className="max-h-56 w-fit max-w-full rounded-[12px] object-contain" />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-full bg-saffron px-4 py-1.5 font-medium">
          {busy ? "يرفع…" : value ? "غيّر الصورة" : "ارفع صورة"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setBusy(true);
              setErr("");
              try {
                const img = await shrink(file);
                const { url } = await admin<{ url: string }>("img-upload", img);
                onChange(url);
              } catch (x) {
                setErr((x as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {value && (
          <button type="button" onClick={() => onChange("")} className="rounded-full bg-sand px-4 py-1.5">
            شيل الصورة
          </button>
        )}
        {err && <span className="rounded-full bg-rose px-3 py-1">{err}</span>}
      </div>
      <span className="text-sm opacity-70">تطلع على شاشة التلفزيون تحت السؤال. استخدم صورك أو صور مسموح استخدامها، واكتب مصدرها في «المصدر».</span>
    </div>
  );
}

/* ———————— نموذج سؤال (إضافة أو تعديل) ———————— */

type Draft = Record<(typeof QUESTION_COLUMNS)[number], string>;
const emptyDraft = (category = ""): Draft => ({
  category,
  difficulty: "1",
  question: "",
  answer: "",
  wrong1: "",
  wrong2: "",
  wrong3: "",
  hint: "",
  image_url: "",
  source: "",
});

function QuestionForm({
  categories,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  categories: Category[];
  initial: Draft;
  submitLabel: string;
  onSubmit: (d: Draft) => Promise<void>;
  onCancel?: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD((x) => ({ ...x, [k]: e.target.value }));

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const v = validateQuestion(d, categories.map((c) => c.id));
        if (!v.ok) return setMsg({ ok: false, text: v.error });
        setBusy(true);
        setMsg(null);
        try {
          await onSubmit(d);
          setMsg({ ok: true, text: "انحفظ ✅" });
        } catch (err) {
          setMsg({ ok: false, text: (err as Error).message });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium">الفئة</span>
          <select value={d.category} onChange={set("category")} className={input} required>
            <option value="">اختر…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">الصعوبة</span>
          <select value={d.difficulty} onChange={set("difficulty")} className={input}>
            <option value="1">١ – سهل</option>
            <option value="2">٢ – متوسط</option>
            <option value="3">٣ – صعب</option>
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="font-medium">السؤال</span>
        <input value={d.question} onChange={set("question")} className={input} required maxLength={300} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium">✅ الجواب الصح</span>
          <input value={d.answer} onChange={set("answer")} className={input} required maxLength={120} />
        </label>
        {(["wrong1", "wrong2", "wrong3"] as const).map((k, i) => (
          <label key={k} className="flex flex-col gap-1">
            <span className="font-medium">❌ جواب غلط {ar(i + 1)}</span>
            <input value={d[k]} onChange={set(k)} className={input} required maxLength={120} />
          </label>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium">تلميح (اختياري)</span>
          <input value={d.hint} onChange={set("hint")} className={input} maxLength={200} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">المصدر (اختياري)</span>
          <input value={d.source} onChange={set("source")} className={input} maxLength={100} />
        </label>
      </div>
      <ImageField value={d.image_url} onChange={(url) => setD((x) => ({ ...x, image_url: url }))} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-[16px] bg-shemagh px-8 py-2.5 font-display text-2xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-60"
        >
          {busy ? "لحظة…" : submitLabel}
        </button>
        <button
          type="button"
          disabled={!d.question.trim()}
          onClick={() => setPreview(true)}
          className="rounded-full bg-white px-4 py-2 disabled:opacity-40"
        >
          👀 معاينة
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            إلغاء
          </button>
        )}
        {msg && <span className={`rounded-full px-3 py-1 ${msg.ok ? "bg-mint" : "bg-rose"}`}>{msg.text}</span>}
      </div>
      {preview && <QuestionPreview q={toPreview(d, categories)} onClose={() => setPreview(false)} />}
    </form>
  );
}

const catLabel = (id: string, categories: Category[]) => {
  const c = categories.find((x) => x.id === id);
  return c ? `${c.emoji} ${c.name}` : "";
};
function toPreview(
  d: { question: string; answer: string; wrong1: string | null; wrong2: string | null; wrong3: string | null; image_url: string | null; category: string },
  categories: Category[],
): PreviewQ {
  return {
    question: d.question.trim(),
    answer: d.answer.trim(),
    wrongs: [d.wrong1, d.wrong2, d.wrong3].map((w) => (w ?? "").trim()).filter(Boolean),
    image_url: d.image_url || null,
    category: catLabel(d.category, categories),
  };
}

/* ———————— سؤال واحد: عرض وتعديل وإيقاف وحذف ———————— */

export type QItem = Omit<QRow, "created_at"> & { created_at?: string };

export function QuestionItem({
  q,
  categories,
  onChanged,
  children,
}: {
  q: QItem;
  categories: Category[];
  onChanged: () => void;
  children?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const catName = (id: string) => {
    const c = categories.find((x) => x.id === id);
    return c ? `${c.emoji} ${c.name}` : id;
  };
  const act = async (action: string, body: Record<string, unknown>) => {
    try {
      await admin(action, body);
      onChanged();
    } catch (e) {
      void notifyError(e);
    }
  };

  if (editing) {
    return (
      <div className="rounded-[20px] bg-sand p-4">
        <QuestionForm
          categories={categories}
          initial={{
            ...emptyDraft(q.category),
            difficulty: String(q.difficulty),
            question: q.question,
            answer: q.answer,
            wrong1: q.wrong1 ?? "",
            wrong2: q.wrong2 ?? "",
            wrong3: q.wrong3 ?? "",
            hint: q.hint ?? "",
            image_url: q.image_url ?? "",
            source: q.source ?? "",
          }}
          submitLabel="احفظ التعديل"
          onSubmit={async (d) => {
            await admin("q-update", { id: q.id, question: d });
            setEditing(false);
            onChanged();
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  return (
    <div className={`flex flex-wrap items-start gap-3 rounded-[20px] bg-white p-4 ${q.active ? "" : "opacity-55"}`}>
      <div className="flex min-w-[240px] flex-1 flex-col gap-1">
        <span className="text-sm opacity-70">
          {catName(q.category)} – {DIFF[q.difficulty]}
          {!q.active && " – ⏸️ موقوف"}
        </span>
        <span className="text-lg font-medium">
          {q.image_url ? "🖼️ " : ""}
          {q.question}
        </span>
        <span className="text-[15px]">
          <b className="text-cardamom">✅ {q.answer}</b>
          <span className="opacity-70"> – ❌ {[q.wrong1, q.wrong2, q.wrong3].filter(Boolean).join("، ")}</span>
        </span>
        {children}
      </div>
      <div className="flex gap-1.5">
        <button type="button" onClick={() => setPreview(true)} className="rounded-full bg-sand px-3 py-1.5" aria-label="معاينة السؤال" title="معاينة">
          👀
        </button>
        <button type="button" onClick={() => setEditing(true)} className="rounded-full bg-sand px-3 py-1.5">
          ✏️ تعديل
        </button>
        <button type="button" onClick={() => act("q-active", { id: q.id, active: !q.active })} className="rounded-full bg-sand px-3 py-1.5">
          {q.active ? "⏸️ إيقاف" : "▶️ تفعيل"}
        </button>
        <button
          type="button"
          onClick={async () => {
            const ok = await ask({ title: "تحذف السؤال؟", body: `«${q.question}»\n\nالحذف نهائي وما يرجع.`, yes: "احذفه", danger: true });
            if (ok) void act("q-delete", { id: q.id });
          }}
          className="rounded-full bg-rose px-3 py-1.5"
          aria-label="حذف السؤال"
        >
          🗑️
        </button>
      </div>
      {preview && <QuestionPreview q={toPreview(q, categories)} onClose={() => setPreview(false)} />}
    </div>
  );
}

/* ———————— تصدير لإكسل ———————— */

export function ExportButton({ category = "" }: { category?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { rows } = await admin<{ rows: Record<string, unknown>[] }>("q-export", { category });
          const { default: writeXlsxFile } = await import("write-excel-file/browser");
          const cols = ["id", ...QUESTION_COLUMNS, "active", "answers", "correct"] as const;
          const head = cols.map((c) => ({ value: c, fontWeight: "bold" as const, backgroundColor: "#FFC93C" }));
          const body = rows.map((r) =>
            cols.map((c) => {
              const v = r[c];
              if (c === "active") return { value: v ? 1 : 0, type: Number };
              if (c === "difficulty" || c === "answers" || c === "correct") return { value: Number(v ?? 0), type: Number };
              return { value: v == null ? "" : String(v), type: String };
            }),
          );
          const date = new Date().toISOString().slice(0, 10);
          await writeXlsxFile([head, ...body], {
            sheet: "الأسئلة",
            rightToLeft: true,
            stickyRowsCount: 1,
            columns: [{ width: 38 }, { width: 14 }, { width: 9 }, { width: 60 }, { width: 22 }, { width: 22 }, { width: 22 }, { width: 22 }, { width: 22 }, { width: 14 }, { width: 14 }, { width: 8 }, { width: 9 }, { width: 9 }],
          }).toFile(`qadaa-questions-${category || "all"}-${date}.xlsx`);
        } catch (e) {
          void notifyError(e, "ما زبط التصدير 😕");
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-full bg-coffee px-4 py-2 font-medium text-paper disabled:opacity-60"
    >
      {busy ? "نجهّز الملف…" : "⬇️ تصدير لإكسل"}
    </button>
  );
}

/* ———————— قائمة الأسئلة ———————— */

export function QuestionsTab({ categories, onChange }: { categories: Category[]; onChange: () => void }) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [inactive, setInactive] = useState(false);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ rows: QRow[]; count: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    admin<{ rows: QRow[]; count: number }>("q-search", { text, category, difficulty, inactive, page })
      .then((r) => {
        setData(r);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [text, category, difficulty, inactive, page]);
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const pages = data ? Math.max(1, Math.ceil(data.count / 50)) : 1;

  return (
    <div className="anim-in flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setPage(0);
          }}
          placeholder="🔎 دوّر في السؤال أو الجواب"
          className={`${input} max-w-[320px]`}
        />
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(0);
          }}
          className={`${input} max-w-[200px]`}
          aria-label="الفئة"
        >
          <option value="">كل الفئات</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.name}
            </option>
          ))}
        </select>
        <select
          value={difficulty}
          onChange={(e) => {
            setDifficulty(e.target.value);
            setPage(0);
          }}
          className={`${input} max-w-[150px]`}
          aria-label="الصعوبة"
        >
          <option value="">كل الصعوبات</option>
          <option value="1">سهل</option>
          <option value="2">متوسط</option>
          <option value="3">صعب</option>
        </select>
        <label className="flex items-center gap-2 rounded-[14px] bg-white px-4">
          <input
            type="checkbox"
            checked={inactive}
            onChange={(e) => {
              setInactive(e.target.checked);
              setPage(0);
            }}
          />
          الموقوفة بس
        </label>
        <span className="ms-auto">
          <ExportButton category={category} />
        </span>
      </div>
      {error && <p className="rounded-2xl bg-rose p-3">{error}</p>}
      {data && <p className="text-[15px] opacity-80">{ar(data.count)} سؤال</p>}
      <div className="flex flex-col gap-2">
        {data?.rows.map((q) => (
          <QuestionItem key={q.id} q={q} categories={categories} onChanged={() => {
            load();
            onChange();
          }} />
        ))}
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-full bg-white px-4 py-2 disabled:opacity-40">
            → السابق
          </button>
          <span>
            {ar(page + 1)} من {ar(pages)}
          </span>
          <button
            type="button"
            disabled={page + 1 >= pages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full bg-white px-4 py-2 disabled:opacity-40"
          >
            التالي ←
          </button>
        </div>
      )}
    </div>
  );
}

/* ———————— إضافة يدوية ورفع ملف إكسل ———————— */

type Parsed = { rows: Record<string, unknown>[]; errors: { row: number; error: string }[]; valid: number; sheet: string };

/** يقرأ ملف الإكسل ويلقى الورقة اللي فيها أعمدة الأسئلة */
async function parseExcel(file: File, categoryIds: string[]): Promise<Parsed> {
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  const sheets = await readXlsxFile(file);
  for (const { sheet, data } of sheets) {
    const headerIndex = data.findIndex(
      (r) => r.some((c) => String(c ?? "").trim() === "question") && r.some((c) => String(c ?? "").trim() === "answer"),
    );
    if (headerIndex < 0) continue;
    const header = data[headerIndex].map((c) => String(c ?? "").trim());
    const rows: Record<string, unknown>[] = [];
    const errors: { row: number; error: string }[] = [];
    let valid = 0;
    data.slice(headerIndex + 1).forEach((r, i) => {
      if (r.every((c) => c === null || String(c).trim() === "")) return;
      const obj: Record<string, unknown> = { __row: headerIndex + i + 2 };
      header.forEach((h, j) => {
        if ((QUESTION_COLUMNS as readonly string[]).includes(h) || h === "id" || h === "active") obj[h] = r[j];
      });
      const v = validateQuestion(obj, categoryIds);
      if (v.ok) valid++;
      else errors.push({ row: obj.__row as number, error: v.error });
      rows.push(obj);
    });
    return { rows, errors, valid, sheet };
  }
  throw new Error("ما لقينا ورقة فيها عمود question وعمود answer. استخدم القالب.");
}

export function UploadTab({ categories, onChange }: { categories: Category[]; onChange: () => void }) {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [fileName, setFileName] = useState("");
  const [mode, setMode] = useState<"skip" | "update">("skip");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="anim-in grid gap-6 lg:grid-cols-2">
      <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5">
        <h2 className="font-display text-3xl">📄 رفع ملف إكسل</h2>
        <p className="leading-relaxed">
          الملف لازم يكون فيه الأعمدة: <code dir="ltr">category, difficulty, question, answer, wrong1, wrong2, wrong3</code>، والباقي
          اختياري (<code dir="ltr">hint, source</code>). الصعوبة ١ أو ٢ أو ٣.
        </p>
        <div className="flex flex-wrap gap-2">
          <a href="/qadaa-questions-template.xlsx" download className="rounded-full bg-sand px-4 py-2 font-medium">
            ⬇️ قالب فاضي
          </a>
          <ExportButton />
        </div>
        <p className="text-[15px] opacity-80">
          للتعديل بالجملة: صدّر الأسئلة، عدّل اللي تبي بالملف (لا تمسح عمود <code dir="ltr">id</code>)، وارفعه هنا. الأسئلة اللي لها
          رقم تتعدّل، والأسطر الجديدة بدون رقم تنضاف. عمود <code dir="ltr">active</code>: ١ مفعّل، ٠ موقوف.
        </p>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[20px] border-4 border-dashed border-coffee/20 p-6 text-center hover:bg-paper">
          <span className="text-4xl">📥</span>
          <span className="font-medium">{fileName || "اختر ملف .xlsx"}</span>
          <input
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setFileName(f.name);
              setParsed(null);
              setResult(null);
              setError(null);
              try {
                setParsed(await parseExcel(f, categories.map((c) => c.id)));
              } catch (err) {
                setError((err as Error).message || "ما قدرنا نقرأ الملف");
              }
              e.target.value = "";
            }}
          />
        </label>
        {error && <p className="rounded-2xl bg-rose p-3">{error}</p>}
        {parsed && (
          <div className="flex flex-col gap-3">
            <p className="text-lg">
              ورقة «{parsed.sheet}»: <b className="text-cardamom">{ar(parsed.valid)} سؤال سليم</b>
              {parsed.errors.length > 0 && <b className="text-shemagh"> – {ar(parsed.errors.length)} فيها مشكلة وبتنترك</b>}
            </p>
            {parsed.errors.length > 0 && (
              <ul className="max-h-[180px] overflow-y-auto rounded-[14px] bg-rose/50 p-3 text-[15px]">
                {parsed.errors.slice(0, 50).map((e) => (
                  <li key={e.row}>
                    سطر {ar(e.row)}: {e.error}
                  </li>
                ))}
              </ul>
            )}
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 font-medium">لو السؤال موجود من قبل بنفس الفئة:</legend>
              <label className="flex items-center gap-2">
                <input type="radio" checked={mode === "skip"} onChange={() => setMode("skip")} /> اتركه مثل ما هو
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={mode === "update"} onChange={() => setMode("update")} /> حدّثه بالأجوبة اللي في الملف
              </label>
            </fieldset>
            <button
              type="button"
              disabled={busy || parsed.valid === 0}
              onClick={async () => {
                setBusy(true);
                setResult(null);
                try {
                  const r = await admin<{ valid: number; written: number; updated: number; unchanged: number; skipped: number; errorCount: number }>("q-import", {
                    rows: parsed.rows,
                    mode,
                  });
                  const parts = [
                    r.written ? (mode === "update" ? `انحفظ ${ar(r.written)} سؤال (جديد أو محدّث)` : `انضاف ${ar(r.written)} سؤال جديد`) : "",
                    r.updated ? `انعدّل ${ar(r.updated)} سؤال` : "",
                    r.unchanged ? `${ar(r.unchanged)} ما تغيّرت` : "",
                    r.skipped ? `${ar(r.skipped)} كانت موجودة وانتركت` : "",
                    r.errorCount ? `❌ ${ar(r.errorCount)} فيها مشكلة` : "",
                  ].filter(Boolean);
                  setResult(`${parts.join(" – ") || "ما تغيّر شي"} ✅`);
                  setParsed(null);
                  setFileName("");
                  onChange();
                } catch (err) {
                  setResult(`❌ ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
              className="self-start rounded-[16px] bg-shemagh px-8 py-2.5 font-display text-2xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-50"
            >
              {busy ? "نرفع…" : `ارفع ${ar(parsed.valid)} سؤال`}
            </button>
          </div>
        )}
        {result && <p className="rounded-2xl bg-mint p-3 text-lg">{result}</p>}
      </section>

      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5">
          <h2 className="font-display text-3xl">✍️ إضافة سؤال يدوي</h2>
          <QuestionForm
            key={formKey}
            categories={categories}
            initial={emptyDraft()}
            submitLabel="أضف السؤال"
            onSubmit={async (d) => {
              await admin("q-add", { question: d });
              onChange();
              setTimeout(() => setFormKey((k) => k + 1), 900);
            }}
          />
        </section>
        <CategoryForm categories={categories} onChange={onChange} />
      </div>
    </div>
  );
}

function CategoryForm({ categories, onChange }: { categories: Category[]; onChange: () => void }) {
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <section className="flex flex-col gap-3 rounded-[24px] bg-white p-5">
      <h2 className="font-display text-2xl">🗂️ الفئات</h2>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            title={c.active ? "اضغط عشان توقفها" : "اضغط عشان تفعّلها"}
            onClick={async () => {
              const ok = await ask(
                c.active
                  ? { title: `توقف «${c.name}»؟`, body: "ما بتطلع أسئلتها في الألعاب لين ترجع تفعّلها.", yes: "أوقفها", danger: true }
                  : { title: `تفعّل «${c.name}»؟`, body: "بترجع أسئلتها تطلع في الألعاب.", yes: "فعّلها" },
              );
              if (!ok) return;
              try {
                await admin("cat-active", { id: c.id, active: !c.active });
                onChange();
              } catch (e) {
                void notifyError(e);
              }
            }}
            className={`rounded-full px-3 py-1 text-[15px] ${c.active ? "bg-sand" : "bg-rose line-through opacity-70"}`}
          >
            {c.emoji} {c.name}
          </button>
        ))}
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg(null);
          try {
            await admin("cat-add", { id, name, emoji });
            setMsg({ ok: true, text: "انضافت ✅" });
            setId("");
            setName("");
            setEmoji("");
            onChange();
          } catch (err) {
            setMsg({ ok: false, text: (err as Error).message });
          }
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm">الرمز (إنجليزي)</span>
          <input value={id} onChange={(e) => setId(e.target.value)} dir="ltr" placeholder="movies" className={`${input} w-[130px]`} required />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">الاسم</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="أفلام" className={`${input} w-[140px]`} required />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">إيموجي</span>
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="🎬" className={`${input} w-[80px]`} />
        </label>
        <button type="submit" className="rounded-[14px] bg-coffee px-5 py-2.5 text-paper">
          أضف فئة
        </button>
      </form>
      {msg && <span className={`self-start rounded-full px-3 py-1 ${msg.ok ? "bg-mint" : "bg-rose"}`}>{msg.text}</span>}
      <p className="text-sm opacity-70">الفئة الجديدة تحتاج رسمة دلّول عشان تطلع حلوة بالألعاب. قولي وأرسمها.</p>
    </section>
  );
}
