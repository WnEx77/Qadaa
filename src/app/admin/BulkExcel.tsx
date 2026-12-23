"use client";

import { useState } from "react";
import { notifyError } from "@/components/Dialogs";
import { BULK, type BulkSet, cleanRow, uniqueKey } from "@/lib/bulk";
import { ar } from "@/lib/room";
import { admin } from "./AdminApp";

type Parsed = { rows: Record<string, unknown>[]; errors: { row: number; error: string }[]; valid: number; edits: number; sheet: string };
type Result = { added: number; skipped: number; updated: number; unchanged: number; errors: { row: number; error: string }[]; errorCount: number };

const date = () => new Date().toISOString().slice(0, 10);

/** يكتب ملف إكسل: صف العناوين ملوّن، والباقي أسطر */
async function writeSheet(set: BulkSet, rows: Record<string, unknown>[], file: string) {
  const cfg = BULK[set];
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const head = cfg.columns.map((c) => ({ value: c, fontWeight: "bold" as const, backgroundColor: "#FFC93C" }));
  const body = rows.map((r) =>
    cfg.columns.map((c) => {
      const v = r[c];
      if (c === "active") return { value: v === false ? 0 : 1, type: Number };
      if (typeof v === "number") return { value: v, type: Number };
      return { value: v == null ? "" : String(v), type: String };
    }),
  );
  await writeXlsxFile([head, ...body], {
    sheet: cfg.title.slice(0, 30),
    rightToLeft: true,
    stickyRowsCount: 1,
    columns: cfg.widths.map((width) => ({ width })),
  }).toFile(file);
}

/** يقرأ الملف ويلقى الورقة اللي فيها الأعمدة المطلوبة، ويتحقق من كل سطر */
async function parse(set: BulkSet, file: File): Promise<Parsed> {
  const cfg = BULK[set];
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  const sheets = await readXlsxFile(file);
  for (const { sheet, data } of sheets) {
    const headerIndex = data.findIndex((r) => cfg.required.every((k) => r.some((c) => String(c ?? "").trim() === k)));
    if (headerIndex < 0) continue;
    const header = data[headerIndex].map((c) => String(c ?? "").trim());
    const rows: Record<string, unknown>[] = [];
    const errors: { row: number; error: string }[] = [];
    const seen = new Set<string>();
    let valid = 0;
    let edits = 0;
    data.slice(headerIndex + 1).forEach((r, i) => {
      if (r.every((c) => c === null || String(c).trim() === "")) return;
      const obj: Record<string, unknown> = { __row: headerIndex + i + 2 };
      header.forEach((h, j) => {
        if (cfg.columns.includes(h)) obj[h] = r[j];
      });
      const c = cleanRow(set, obj);
      if (!c.ok) return errors.push({ row: obj.__row as number, error: c.error });
      const key = uniqueKey(set, c.row);
      if (seen.has(key)) return errors.push({ row: obj.__row as number, error: "مكرر داخل نفس الملف" });
      seen.add(key);
      valid++;
      if (c.id) edits++;
      rows.push(obj);
    });
    return { rows, errors, valid, edits, sheet };
  }
  throw new Error(`ما لقينا ورقة فيها الأعمدة: ${cfg.required.join("، ")}. نزّل القالب واستخدمه.`);
}

/** تصدير ورفع بالجملة لنوع محتوى واحد */
export default function BulkExcel({ set, onDone }: { set: BulkSet; onDone: () => void }) {
  const cfg = BULK[set];
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"" | "export" | "upload">("");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const exportAll = async () => {
    setBusy("export");
    try {
      const { rows } = await admin<{ rows: Record<string, unknown>[] }>("bulk-export", { set });
      await writeSheet(set, rows, `qadaa-${set}-${date()}.xlsx`);
    } catch (e) {
      void notifyError(e, "ما زبط التصدير 😕");
    }
    setBusy("");
  };

  return (
    <section className="rounded-[20px] bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold">📑 {cfg.title} بالإكسل:</span>
        <button type="button" disabled={!!busy} onClick={exportAll} className="rounded-full bg-coffee px-4 py-2 font-medium text-paper disabled:opacity-60">
          {busy === "export" ? "نجهّز الملف…" : "⬇️ تصدير الكل"}
        </button>
        <button type="button" onClick={() => writeSheet(set, [cfg.example], `qadaa-${set}-template.xlsx`).catch((e) => notifyError(e))} className="rounded-full bg-sand px-4 py-2 font-medium">
          ⬇️ قالب فيه مثال
        </button>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="rounded-full bg-sand px-4 py-2 font-medium">
          📥 رفع ملف {open ? "▴" : "▾"}
        </button>
      </div>
      {open && (
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-[15px] leading-relaxed opacity-80">
            الأعمدة: <code dir="ltr">{cfg.columns.join(", ")}</code>. اللازم منها: <code dir="ltr">{cfg.required.join(", ")}</code>. للتعديل بالجملة: صدّر، عدّل بالملف بدون ما
            تمسح عمود <code dir="ltr">id</code>، وارفعه. الأسطر اللي بدون <code dir="ltr">id</code> تنضاف جديدة، واللي موجودة من قبل تنترك. عمود{" "}
            <code dir="ltr">active</code>: ١ مفعّل و٠ موقوف.
            {set !== "taboo" && set !== "outsider" && (
              <>
                {" "}
                عمود <code dir="ltr">mode</code>: <code dir="ltr">saudi</code> أو <code dir="ltr">gulf</code> أو <code dir="ltr">world</code>.
              </>
            )}
          </p>
          <label className="flex cursor-pointer flex-col items-center gap-1 rounded-[18px] border-4 border-dashed border-coffee/20 p-4 text-center hover:bg-paper">
            <span className="text-3xl">📥</span>
            <span className="font-medium">{fileName || "اختر ملف .xlsx"}</span>
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setFileName(f.name);
                setParsed(null);
                setResult(null);
                setError(null);
                try {
                  setParsed(await parse(set, f));
                } catch (err) {
                  setError((err as Error).message || "ما قدرنا نقرأ الملف");
                }
              }}
            />
          </label>
          {error && <p className="rounded-2xl bg-rose p-3">{error}</p>}
          {parsed && (
            <div className="flex flex-col gap-2">
              <p className="text-lg">
                ورقة «{parsed.sheet}»: <b className="text-cardamom">{ar(parsed.valid)} سطر سليم</b>
                {parsed.edits > 0 && <> (منها {ar(parsed.edits)} تعديل على موجود)</>}
                {parsed.errors.length > 0 && <b className="text-shemagh"> – {ar(parsed.errors.length)} فيها مشكلة وبتنترك</b>}
              </p>
              {parsed.errors.length > 0 && (
                <ul className="max-h-[160px] overflow-y-auto rounded-[14px] bg-rose/50 p-3 text-[15px]">
                  {parsed.errors.slice(0, 60).map((e, i) => (
                    <li key={i}>
                      سطر {ar(e.row)}: {e.error}
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                disabled={!!busy || parsed.valid === 0}
                onClick={async () => {
                  setBusy("upload");
                  try {
                    const r = await admin<Result>("bulk-import", { set, rows: parsed.rows });
                    setResult(r);
                    setParsed(null);
                    setFileName("");
                    onDone();
                  } catch (e) {
                    void notifyError(e, "ما زبط الرفع 😕");
                  }
                  setBusy("");
                }}
                className="self-start rounded-[16px] bg-shemagh px-6 py-2.5 font-display text-xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-50"
              >
                {busy === "upload" ? "نرفع…" : `ارفع ${ar(parsed.valid)} سطر`}
              </button>
            </div>
          )}
          {result && (
            <div className="rounded-[14px] bg-mint p-3">
              <p className="font-medium">
                {[
                  result.added ? `انضاف ${ar(result.added)}` : "",
                  result.updated ? `انعدّل ${ar(result.updated)}` : "",
                  result.unchanged ? `${ar(result.unchanged)} ما تغيّرت` : "",
                  result.skipped ? `${ar(result.skipped)} كانت موجودة وانتركت` : "",
                ]
                  .filter(Boolean)
                  .join(" – ") || "ما تغيّر شي"}{" "}
                ✅
              </p>
              {result.errorCount > 0 && (
                <ul className="mt-2 text-[15px] text-shemagh">
                  {result.errors.map((e, i) => (
                    <li key={i}>{e.row ? `سطر ${ar(e.row)}: ` : ""}{e.error}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
