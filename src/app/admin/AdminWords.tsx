"use client";

import { useCallback, useEffect, useState } from "react";
import { ask, notifyError, toast } from "@/components/Dialogs";
import { OUTSIDER_CATEGORIES } from "@/lib/words";
import { ar } from "@/lib/room";
import BulkExcel from "./BulkExcel";
import { admin } from "./AdminApp";

type OWord = { id: string; category: string; word: string; active: boolean };
type TCard = { id: string; word: string; taboo: string[]; active: boolean; difficulty?: number };
const LEVELS: [number, string][] = [[1, "سهلة 🙂"], [2, "متوسطة 🤔"], [3, "صعبة 🔥"]];

const input = "w-full rounded-[14px] bg-white px-4 py-2.5 ring-2 ring-coffee/10 focus:ring-coffee/40 focus:outline-none";
/** أقل عدد كلمات في الفئة قبل ما اللعبة ترجع لكلمات الكود */
const MIN_WORDS = 3;

/** تبويب الكلمات: «برا السالفة» و«ولا كلمة» */
export default function WordsTab() {
  const [data, setData] = useState<{ outsider: OWord[]; taboo: TCard[] } | null>(null);
  const [game, setGame] = useState<"outsider" | "taboo">("outsider");
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    admin<{ outsider: OWord[]; taboo: TCard[] }>("words-list")
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p className="rounded-2xl bg-rose p-3">{error}</p>;
  if (!data) return <p>لحظة…</p>;

  return (
    <div className="anim-in flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="اللعبة">
        {(
          [
            ["outsider", `🕵️ برا السالفة (${ar(data.outsider.filter((w) => w.active).length)})`],
            ["taboo", `🤐 ولا كلمة (${ar(data.taboo.filter((w) => w.active).length)})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={game === id}
            onClick={() => setGame(id)}
            className={`rounded-full px-5 py-2 text-lg ${game === id ? "bg-coffee text-paper" : "bg-white"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <BulkExcel key={game} set={game} onDone={load} />
      {game === "outsider" ? <OutsiderWords rows={data.outsider} onChange={load} /> : <TabooCards rows={data.taboo} onChange={load} />}
    </div>
  );
}

async function save(game: "outsider" | "taboo", row: Record<string, unknown>) {
  await admin("word-save", { game, row });
}
async function remove(game: "outsider" | "taboo", id: string, label: string) {
  const ok = await ask({ title: "تحذفها؟", body: `«${label}»\n\nالحذف نهائي. لو تبي ترجعها بعدين، أوقفها بدل الحذف.`, yes: "احذفها", danger: true });
  if (!ok) return false;
  await admin("word-delete", { game, id });
  return true;
}

function OutsiderWords({ rows, onChange }: { rows: OWord[]; onChange: () => void }) {
  const [cat, setCat] = useState(OUTSIDER_CATEGORIES[0].id);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState<{ id: string; word: string } | null>(null);
  const inCat = rows.filter((r) => r.category === cat);
  const activeIn = (id: string) => rows.filter((r) => r.category === id && r.active).length;

  const run = async (f: () => Promise<unknown>, msg?: string) => {
    setBusy(true);
    try {
      await f();
      if (msg) toast({ title: msg, mood: "happy" });
      onChange();
    } catch (e) {
      notifyError(e);
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-2xl bg-sand p-4 leading-relaxed">
        كل جولة تاخذ كلمة من الفئة اللي اختاروها. الكلمات اللي ما انلعبت على الجهاز تطلع أول. الفئة اللي فيها أقل من {ar(MIN_WORDS)} كلمات
        شغّالة ترجع لكلماتها الأصلية.
      </p>
      <div className="flex flex-wrap gap-2">
        {OUTSIDER_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={cat === c.id}
            onClick={() => setCat(c.id)}
            className={`rounded-full px-4 py-1.5 ${cat === c.id ? "bg-saffron ring-2 ring-coffee" : "bg-white"} ${activeIn(c.id) < MIN_WORDS ? "text-shemagh" : ""}`}
          >
            {c.emoji} {c.name} ({ar(activeIn(c.id))})
          </button>
        ))}
      </div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const w = word.trim();
          if (!w) return;
          void run(async () => {
            await save("outsider", { category: cat, word: w });
            setWord("");
          }, `انضافت «${w}» ✅`);
        }}
      >
        <label className="min-w-[220px] flex-1">
          <span className="sr-only">كلمة جديدة</span>
          <input value={word} maxLength={40} onChange={(e) => setWord(e.target.value)} className={input} placeholder="كلمة جديدة في هالفئة…" />
        </label>
        <button type="submit" disabled={busy || !word.trim()} className="rounded-[14px] bg-shemagh px-6 py-2.5 font-bold text-white disabled:opacity-40">
          ➕ أضف
        </button>
      </form>
      <ul className="flex flex-wrap gap-2">
        {inCat.map((r) =>
          edit?.id === r.id ? (
            <li key={r.id}>
              <form
                className="flex items-center gap-1 rounded-full bg-white p-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    await save("outsider", { id: r.id, category: r.category, word: edit.word, active: r.active });
                    setEdit(null);
                  });
                }}
              >
                <input autoFocus value={edit.word} maxLength={40} onChange={(e) => setEdit({ ...edit, word: e.target.value })} className="w-36 rounded-full bg-sand px-3 py-1" aria-label="عدّل الكلمة" />
                <button type="submit" className="rounded-full bg-cardamom px-3 py-1 text-white">
                  حفظ
                </button>
                <button type="button" onClick={() => setEdit(null)} className="px-2">
                  ✕
                </button>
              </form>
            </li>
          ) : (
            <li key={r.id} className={`flex items-center gap-1 rounded-full bg-white py-1 ps-4 pe-1 ${r.active ? "" : "opacity-50 line-through"}`}>
              <span className="font-medium">{r.word}</span>
              <button type="button" onClick={() => setEdit({ id: r.id, word: r.word })} className="rounded-full px-2 py-1 hover:bg-sand" aria-label={`عدّل ${r.word}`}>
                ✏️
              </button>
              <button
                type="button"
                onClick={() => run(() => save("outsider", { ...r, active: !r.active }))}
                className="rounded-full px-2 py-1 hover:bg-sand"
                aria-label={r.active ? `أوقف ${r.word}` : `شغّل ${r.word}`}
                title={r.active ? "إيقاف" : "تشغيل"}
              >
                {r.active ? "⏸️" : "▶️"}
              </button>
              <button type="button" onClick={() => run(() => remove("outsider", r.id, r.word))} className="rounded-full px-2 py-1 hover:bg-rose" aria-label={`احذف ${r.word}`}>
                🗑️
              </button>
            </li>
          ),
        )}
        {!inCat.length && <li className="opacity-70">ما فيه كلمات في هالفئة للحين.</li>}
      </ul>
    </div>
  );
}

const EMPTY_CARD = { word: "", taboo: ["", "", "", ""], difficulty: 1 };

function TabooCards({ rows, onChange }: { rows: TCard[]; onChange: () => void }) {
  const [draft, setDraft] = useState<{ id?: string; word: string; taboo: string[]; active?: boolean; difficulty?: number }>(EMPTY_CARD);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const shown = rows.filter((r) => !q || r.word.includes(q) || r.taboo.some((t) => t.includes(q)));

  const submit = async () => {
    setBusy(true);
    try {
      await save("taboo", draft);
      toast({ title: draft.id ? "انحفظ التعديل ✅" : `انضافت «${draft.word.trim()}» ✅`, mood: "happy" });
      setDraft(EMPTY_CARD);
      onChange();
    } catch (e) {
      notifyError(e);
    }
    setBusy(false);
  };
  const run = async (f: () => Promise<unknown>) => {
    try {
      await f();
      onChange();
    } catch (e) {
      notifyError(e);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-col gap-3 rounded-[20px] bg-sand p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <h3 className="font-display text-2xl">{draft.id ? "✏️ تعديل بطاقة" : "➕ بطاقة جديدة"}</h3>
        <label className="flex flex-col gap-1">
          <span className="font-medium">الكلمة اللي يشرحها</span>
          <input value={draft.word} maxLength={40} onChange={(e) => setDraft({ ...draft, word: e.target.value })} className={input} required />
        </label>
        <div className="grid gap-2 sm:grid-cols-4">
          {draft.taboo.map((t, i) => (
            <label key={i} className="flex flex-col gap-1">
              <span className="text-sm font-medium">🚫 ممنوعة {ar(i + 1)}</span>
              <input
                value={t}
                maxLength={40}
                required
                onChange={(e) => setDraft({ ...draft, taboo: draft.taboo.map((x, j) => (j === i ? e.target.value : x)) })}
                className={input}
              />
            </label>
          ))}
        </div>
        <label className="flex flex-wrap items-center gap-2">
          <span className="font-medium">الصعوبة (لكلمة السر)</span>
          <select value={draft.difficulty ?? 1} onChange={(e) => setDraft({ ...draft, difficulty: Number(e.target.value) })} className={input.replace("w-full", "w-auto")}>
            {LEVELS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="rounded-[14px] bg-shemagh px-6 py-2.5 font-bold text-white disabled:opacity-40">
            {busy ? "لحظة…" : draft.id ? "احفظ التعديل" : "أضف البطاقة"}
          </button>
          {draft.id && (
            <button type="button" onClick={() => setDraft(EMPTY_CARD)}>
              إلغاء
            </button>
          )}
        </div>
      </form>
      <label>
        <span className="sr-only">دوّر</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} className={input} placeholder="🔎 دوّر على كلمة…" />
      </label>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((r) => (
          <div key={r.id} className={`flex flex-col gap-2 rounded-[18px] bg-white p-3 ${r.active ? "" : "opacity-50"}`}>
            <div className="flex items-center gap-2">
              <span className="flex-1 font-display text-2xl">{r.word}</span>
              <span className="text-sm">{LEVELS.find(([v]) => v === (r.difficulty ?? 1))?.[1]}</span>
              {!r.active && <span className="text-sm">⏸️ موقوفة</span>}
            </div>
            <div className="flex flex-wrap gap-1">
              {r.taboo.map((t) => (
                <span key={t} className="rounded-full bg-rose px-2.5 py-0.5 text-sm">
                  🚫 {t}
                </span>
              ))}
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setDraft({ id: r.id, word: r.word, taboo: [...r.taboo], active: r.active, difficulty: r.difficulty ?? 1 })} className="rounded-full bg-sand px-3 py-1">
                ✏️ تعديل
              </button>
              <button type="button" onClick={() => run(() => save("taboo", { ...r, active: !r.active }))} className="rounded-full bg-sand px-3 py-1">
                {r.active ? "⏸️ إيقاف" : "▶️ تشغيل"}
              </button>
              <button type="button" onClick={() => run(() => remove("taboo", r.id, r.word))} className="rounded-full bg-rose px-3 py-1" aria-label={`احذف ${r.word}`}>
                🗑️
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
