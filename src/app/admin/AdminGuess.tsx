"use client";

import { useCallback, useEffect, useState } from "react";
import { ask, notifyError, toast } from "@/components/Dialogs";
import { type GuessMode, MODE_LABELS, bigText } from "@/lib/guess";
import BulkExcel from "./BulkExcel";
import { admin } from "./AdminApp";

type Row = {
  id?: string;
  mode: GuessMode;
  category: string;
  question: string;
  note: string | null;
  unit: string;
  answer: number;
  explanation: string | null;
  source_url: string;
  as_of: number | null;
  difficulty: number;
  active: boolean;
};

const EMPTY: Row = {
  mode: "saudi",
  category: "",
  question: "",
  note: "",
  unit: "",
  answer: 0,
  explanation: "",
  source_url: "",
  as_of: new Date().getFullYear(),
  difficulty: 2,
  active: true,
};
const DIFF = ["", "سهل", "متوسط", "صعب"];
/** الأرقام اللي صار لها أكثر من سنتين ممكن تكون تغيرت */
const STALE_AFTER = 2;

/** تبويب «خمّنها»: أسئلة جوابها رقم */
export default function GuessTab() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [mode, setMode] = useState<GuessMode | "stale">("saudi");
  const [editing, setEditing] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);
  const year = new Date().getFullYear();

  const load = useCallback(() => {
    admin<{ rows: Row[] }>("guess-list")
      .then((d) => setRows(d.rows))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p className="rounded-2xl bg-rose p-3">{error}</p>;
  if (!rows) return <p>لحظة…</p>;

  const stale = (r: Row) => r.as_of !== null && year - r.as_of > STALE_AFTER;
  const shown = rows.filter((r) => (mode === "stale" ? stale(r) : r.mode === mode));
  const count = (m: GuessMode) => rows.filter((r) => r.mode === m && r.active).length;

  return (
    <div className="anim-in flex flex-col gap-4">
      <BulkExcel set="guess" onDone={load} />
      <div className="flex flex-wrap items-center gap-2">
        {(["saudi", "gulf", "world"] as GuessMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-full px-4 py-2 font-bold ${mode === m ? "bg-coffee text-paper" : "bg-white"}`}
          >
            {MODE_LABELS[m]} ({count(m).toLocaleString("ar-SA")})
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMode("stale")}
          className={`rounded-full px-4 py-2 font-bold ${mode === "stale" ? "bg-shemagh text-white" : "bg-white"}`}
        >
          ⏰ تحتاج تحديث ({rows.filter(stale).length.toLocaleString("ar-SA")})
        </button>
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY, mode: mode === "stale" ? "saudi" : mode })}
          className="ms-auto rounded-full bg-cardamom px-5 py-2 font-bold text-white"
        >
          + سؤال جديد
        </button>
      </div>

      {mode === "stale" && (
        <p className="rounded-2xl bg-sand p-3">أرقام صار لها أكثر من سنتين. افتح المصدر وتأكد إن الرقم ما تغيّر، وحدّث السنة.</p>
      )}

      {editing && <GuessForm row={editing} onClose={() => setEditing(null)} onSaved={() => (setEditing(null), load())} />}

      <div className="flex flex-col gap-2">
        {shown.map((r) => (
          <div key={r.id} className={`flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 ${r.active ? "" : "opacity-50"}`}>
            <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-1">
              <span className="font-medium leading-relaxed">{r.question}</span>
              <span className="text-sm opacity-70">
                {r.category} – {DIFF[r.difficulty]} – {r.as_of ? `${r.as_of.toLocaleString("ar-SA", { useGrouping: false })}` : "بدون سنة"}
                {stale(r) ? " ⏰" : ""} {r.active ? "" : "– مخفي"}
              </span>
            </div>
            <span className="font-display text-2xl">
              {bigText(r.answer)} <span className="text-base">{r.unit}</span>
            </span>
            <a href={r.source_url} target="_blank" rel="noopener noreferrer" className="text-sm underline">
              المصدر
            </a>
            <button type="button" onClick={() => setEditing(r)} className="rounded-full bg-sand px-4 py-1.5 font-medium">
              تعديل
            </button>
          </div>
        ))}
        {!shown.length && <p className="rounded-2xl bg-white p-5 text-center">ما فيه أسئلة هنا</p>}
      </div>
    </div>
  );
}

function GuessForm({ row, onClose, onSaved }: { row: Row; onClose: () => void; onSaved: () => void }) {
  const [r, setR] = useState<Row>(row);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Row>(k: K, v: Row[K]) => setR((o) => ({ ...o, [k]: v }));
  const box = "w-full rounded-xl bg-paper px-3 py-2 outline-none focus:ring-2 focus:ring-coffee";
  const field = (label: string, el: React.ReactNode, wide = false) => (
    <label className={`flex flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="text-sm opacity-70">{label}</span>
      {el}
    </label>
  );

  return (
    <form
      className="grid gap-3 rounded-2xl bg-white p-4 ring-4 ring-saffron sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await admin("guess-save", { row: r });
          toast({ title: "انحفظ ✅", mood: "wow" });
          onSaved();
        } catch (err) {
          notifyError(err);
        }
        setBusy(false);
      }}
    >
      {field(
        "السؤال",
        <textarea required rows={2} value={r.question} onChange={(e) => set("question", e.target.value)} className={box} />,
        true,
      )}
      {field("توضيح تحت السؤال (اختياري)", <input value={r.note ?? ""} onChange={(e) => set("note", e.target.value)} className={box} />, true)}
      {field(
        "الجواب (رقم)",
        <input
          required
          type="number"
          step="any"
          min={0}
          dir="ltr"
          value={r.answer || ""}
          onChange={(e) => set("answer", Number(e.target.value))}
          className={box}
        />,
      )}
      {field("الوحدة (مثل: دقيقة، مليون برقر)", <input required value={r.unit} onChange={(e) => set("unit", e.target.value)} className={box} />)}
      {field(
        "الوضع",
        <select value={r.mode} onChange={(e) => set("mode", e.target.value as GuessMode)} className={box}>
          {(["saudi", "gulf", "world"] as GuessMode[]).map((m) => (
            <option key={m} value={m}>
              {MODE_LABELS[m]}
            </option>
          ))}
        </select>,
      )}
      {field("الفئة (مثل: أكل، مباني، ناس)", <input required value={r.category} onChange={(e) => set("category", e.target.value)} className={box} />)}
      {field(
        "الصعوبة",
        <select value={r.difficulty} onChange={(e) => set("difficulty", Number(e.target.value))} className={box}>
          <option value={1}>سهل</option>
          <option value={2}>متوسط</option>
          <option value={3}>صعب</option>
        </select>,
      )}
      {field(
        "سنة الرقم",
        <input type="number" dir="ltr" value={r.as_of ?? ""} onChange={(e) => set("as_of", e.target.value ? Number(e.target.value) : null)} className={box} />,
      )}
      {field(
        "الشرح بعد الكشف",
        <textarea rows={2} value={r.explanation ?? ""} onChange={(e) => set("explanation", e.target.value)} className={box} />,
        true,
      )}
      {field(
        "رابط المصدر",
        <input required type="url" dir="ltr" value={r.source_url} onChange={(e) => set("source_url", e.target.value)} className={box} />,
        true,
      )}
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={r.active} onChange={(e) => set("active", e.target.checked)} />
        ظاهر في اللعبة
      </label>
      <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
        {r.id && (
          <button
            type="button"
            onClick={async () => {
              if (!(await ask({ title: "تحذف السؤال؟", body: "ما يرجع بعد الحذف. تقدر بدال كذا تخفيه.", yes: "احذف", danger: true }))) return;
              try {
                await admin("guess-delete", { id: r.id });
                toast({ title: "انحذف 🗑️" });
                onSaved();
              } catch (err) {
                notifyError(err);
              }
            }}
            className="me-auto rounded-xl bg-rose px-4 py-2 font-medium"
          >
            حذف
          </button>
        )}
        <button type="button" onClick={onClose} className="rounded-xl bg-sand px-5 py-2 font-medium">
          إلغاء
        </button>
        <button type="submit" disabled={busy} className="rounded-xl bg-coffee px-6 py-2 font-bold text-paper disabled:opacity-50">
          {busy ? "لحظة…" : "احفظ"}
        </button>
      </div>
    </form>
  );
}
