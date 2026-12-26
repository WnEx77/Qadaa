"use client";

import { useCallback, useEffect, useState } from "react";
import { ask, notifyError, toast } from "@/components/Dialogs";
import SaudiMap, { Star, fullView, useMapGestures } from "@/components/SaudiMap";
import { MAPS, type MapId, mapOf, toLatLng, toXY } from "@/lib/geo";
import { ar } from "@/lib/room";
import BulkExcel from "./BulkExcel";
import { admin } from "./AdminApp";
import { shrink } from "./AdminQuestions";

type Place = {
  id?: string;
  mode: MapId;
  difficulty: number;
  image_url: string;
  lat: number | null;
  lng: number | null;
  place: string;
  credit: string;
  source_url: string;
  active: boolean;
};
const EMPTY: Place = { mode: "saudi", difficulty: 2, image_url: "", lat: null, lng: null, place: "", credit: "", source_url: "", active: true };
const DIFF = ["", "سهلة", "متوسطة", "صعبة"];
const input = "w-full rounded-[14px] bg-white px-4 py-2.5 ring-2 ring-coffee/10 focus:ring-coffee/40 focus:outline-none";

/** تبويب «وين الصورة؟»: صور الأماكن ومكانها على الخريطة */
export default function GeoTab() {
  const [rows, setRows] = useState<Place[] | null>(null);
  const [editing, setEditing] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [diff, setDiff] = useState(0);
  const [mode, setMode] = useState<MapId>("saudi");

  const load = useCallback(() => {
    admin<{ rows: (Omit<Place, "credit" | "source_url"> & { credit: string | null; source_url: string | null })[] }>("geo-list")
      .then((d) => setRows(d.rows.map((r) => ({ ...r, credit: r.credit ?? "", source_url: r.source_url ?? "" }))))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p className="rounded-2xl bg-rose p-3">{error}</p>;
  if (!rows) return <p>لحظة…</p>;
  if (editing)
    return (
      <PlaceForm
        initial={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />
    );

  const inMode = rows.filter((r) => (r.mode ?? "saudi") === mode);
  const count = (d: number) => inMode.filter((r) => r.active && r.difficulty === d).length;
  const shown = inMode.filter((r) => !diff || r.difficulty === diff);

  return (
    <div className="anim-in flex flex-col gap-4">
      <BulkExcel set="geo" onDone={load} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY, mode })}
          className="rounded-[16px] bg-shemagh px-6 py-2.5 font-display text-2xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)]"
        >
          ➕ صورة جديدة
        </button>
        {[0, 1, 2, 3].map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={diff === d}
            onClick={() => setDiff(d)}
            className={`rounded-full px-4 py-2 ${diff === d ? "bg-coffee text-paper" : "bg-white"}`}
          >
            {d ? `${DIFF[d]} (${ar(count(d))})` : `الكل (${ar(inMode.filter((r) => r.active).length)})`}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="المنطقة">
        {(Object.keys(MAPS) as MapId[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full px-5 py-2 text-lg ${mode === m ? "bg-saffron ring-2 ring-coffee" : "bg-white"}`}
          >
            {MAPS[m].label} ({ar(rows.filter((r) => (r.mode ?? "saudi") === m && r.active).length)})
          </button>
        ))}
      </div>
      <p className="rounded-2xl bg-sand p-4 leading-relaxed">
        الجولة تاخذ الثلث الأول من السهلة، بعدها المتوسطة، والأخير صعبة. فخل كل صعوبة فيها صور كفاية (٨ أو أكثر). استخدم صورك أو صور
        مسموح استخدامها، واكتب صاحبها في «حقوق الصورة».
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((r) => (
          <div key={r.id} className={`flex flex-col gap-2 rounded-[20px] bg-white p-3 ${r.active ? "" : "opacity-55"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={r.image_url} alt={r.place} loading="lazy" className="aspect-[4/3] w-full rounded-[14px] object-cover" />
            <span className="font-display text-2xl">{r.place}</span>
            <span className="text-sm">
              {DIFF[r.difficulty]}
              {!r.active && " – ⏸️ موقوفة"}
              {r.credit && ` – 📷 ${r.credit}`}
            </span>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setEditing(r)} className="rounded-full bg-sand px-3 py-1.5">
                ✏️ تعديل
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await admin("geo-save", { row: { ...r, active: !r.active } });
                    load();
                  } catch (e) {
                    notifyError(e);
                  }
                }}
                className="rounded-full bg-sand px-3 py-1.5"
              >
                {r.active ? "⏸️ إيقاف" : "▶️ تفعيل"}
              </button>
              <button
                type="button"
                aria-label={`احذف ${r.place}`}
                onClick={async () => {
                  const ok = await ask({ title: "تحذف الصورة؟", body: `«${r.place}»\n\nالحذف نهائي.`, yes: "احذفها", danger: true });
                  if (!ok) return;
                  try {
                    await admin("geo-delete", { id: r.id });
                    load();
                  } catch (e) {
                    notifyError(e);
                  }
                }}
                className="rounded-full bg-rose px-3 py-1.5"
              >
                🗑️
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PlaceForm({ initial, onClose, onSaved }: { initial: Place; onClose: () => void; onSaved: () => void }) {
  const [p, setP] = useState<Place>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [px, setPx] = useState(600);
  const M = mapOf(p.mode);
  const { view, setView, svg, handlers, zoomButton } = useMapGestures((x, y) => {
    const ll = toLatLng(x, y, M);
    setP((v) => ({ ...v, lat: Math.round(ll.lat * 10000) / 10000, lng: Math.round(ll.lng * 10000) / 10000 }));
  }, M);
  const pin = p.lat !== null && p.lng !== null ? toXY({ lat: p.lat, lng: p.lng }, M) : null;
  const set = (k: keyof Place) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setP((v) => ({ ...v, [k]: e.target.value }));

  const submit = async () => {
    setBusy(true);
    try {
      await admin("geo-save", { row: p });
      toast({ title: initial.id ? "انحفظ التعديل ✅" : `انضافت «${p.place}» ✅`, mood: "wow" });
      onSaved();
    } catch (e) {
      notifyError(e);
    }
    setBusy(false);
  };

  return (
    <form
      className="anim-in flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex items-center gap-3">
        <h2 className="flex-1 font-display text-3xl">{initial.id ? "✏️ تعديل صورة" : "➕ صورة جديدة"}</h2>
        <label className="flex items-center gap-2">
          <span className="font-medium">المنطقة</span>
          <select
            value={p.mode}
            onChange={(e) => {
              const m = e.target.value as MapId;
              // خريطة ثانية: نشيل الدبوس ونرجع للخريطة كاملة
              setP((v) => ({ ...v, mode: m, lat: null, lng: null }));
              setView(fullView(MAPS[m]));
            }}
            className="rounded-full bg-white px-4 py-2"
          >
            {(Object.keys(MAPS) as MapId[]).map((m) => (
              <option key={m} value={m}>
                {MAPS[m].label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={onClose} className="rounded-full bg-white px-4 py-2">
          ← رجوع
        </button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* الصورة */}
        <div className="flex flex-col gap-2 rounded-[20px] bg-white p-3">
          <span className="font-medium">١. الصورة</span>
          {p.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image_url} alt="الصورة" className="max-h-[360px] w-full rounded-[14px] object-contain" />
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-[14px] bg-sand text-center">ارفع صورة للمكان 🏞️</div>
          )}
          <label className="w-fit cursor-pointer rounded-full bg-saffron px-4 py-1.5 font-medium">
            {uploading ? "يرفع…" : p.image_url ? "غيّر الصورة" : "ارفع صورة"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setUploading(true);
                try {
                  const img = await shrink(file);
                  const { url } = await admin<{ url: string }>("img-upload", { ...img, folder: "geo" });
                  setP((v) => ({ ...v, image_url: url }));
                } catch (x) {
                  notifyError(x);
                }
                setUploading(false);
              }}
            />
          </label>
          <span className="text-sm opacity-70">لا تختار صورة فيها اسم المكان مكتوب، عشان ما تنحرق 😅</span>
        </div>
        {/* الخريطة */}
        <div className="flex flex-col gap-2 rounded-[20px] bg-white p-3">
          <span className="font-medium">
            ٢. وين المكان؟ اضغط على الخريطة{" "}
            {pin && (
              <span dir="ltr" className="text-sm opacity-60">
                ({p.lat}, {p.lng})
              </span>
            )}
          </span>
          <div
            className="relative w-full overflow-hidden rounded-[14px] bg-[#bfe3f2]"
            style={{ aspectRatio: `${M.W} / ${M.H}`, maxHeight: 520 }}
            ref={(el) => {
              if (el && Math.abs(el.clientWidth - px) > 4) setPx(el.clientWidth);
            }}
          >
            <SaudiMap map={M} view={view} pxWidth={px} svgRef={svg} className="absolute inset-0 h-full w-full touch-none select-none" {...handlers}>
              {(k) => pin && <Star x={pin.x} y={pin.y} k={k * 1.2} />}
            </SaudiMap>
            <div className="absolute bottom-2 left-2 flex flex-col gap-2">
              <button type="button" aria-label="كبّر" onClick={() => zoomButton(1.6)} className="h-10 w-10 rounded-full bg-white text-2xl shadow">
                +
              </button>
              <button type="button" aria-label="صغّر" onClick={() => zoomButton(1 / 1.6)} className="h-10 w-10 rounded-full bg-white text-2xl shadow">
                −
              </button>
            </div>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer">أو اكتب الإحداثيات بنفسك</summary>
            <div className="mt-2 grid grid-cols-2 gap-2" dir="ltr">
              <input
                className={input}
                inputMode="decimal"
                placeholder="lat 24.7136"
                value={p.lat ?? ""}
                onChange={(e) => setP((v) => ({ ...v, lat: e.target.value === "" ? null : Number(e.target.value) }))}
                aria-label="خط العرض"
              />
              <input
                className={input}
                inputMode="decimal"
                placeholder="lng 46.6753"
                value={p.lng ?? ""}
                onChange={(e) => setP((v) => ({ ...v, lng: e.target.value === "" ? null : Number(e.target.value) }))}
                aria-label="خط الطول"
              />
            </div>
          </details>
        </div>
      </div>
      <div className="grid gap-3 rounded-[20px] bg-sand p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium">٣. اسم المكان (يطلع بعد الجواب)</span>
          <input value={p.place} onChange={set("place")} maxLength={120} required className={input} placeholder="مثلاً: قلعة تبوك" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">الصعوبة</span>
          <select value={p.difficulty} onChange={(e) => setP((v) => ({ ...v, difficulty: Number(e.target.value) }))} className={input}>
            <option value={1}>١ – سهلة (معلم مشهور)</option>
            <option value={2}>٢ – متوسطة</option>
            <option value={3}>٣ – صعبة (طبيعة أو مكان قليل يعرفه)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">حقوق الصورة (اختياري)</span>
          <input value={p.credit} onChange={set("credit")} maxLength={200} className={input} placeholder="اسم المصوّر – الرخصة" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">رابط المصدر (اختياري)</span>
          <input value={p.source_url} onChange={set("source_url")} maxLength={600} dir="ltr" className={input} placeholder="https://…" />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || uploading || !p.image_url || !pin || !p.place.trim()}
          className="rounded-[16px] bg-shemagh px-8 py-2.5 font-display text-2xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-40"
        >
          {busy ? "يحفظ…" : initial.id ? "احفظ التعديل" : "أضف الصورة"}
        </button>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={p.active} onChange={(e) => setP((v) => ({ ...v, active: e.target.checked }))} className="h-5 w-5" />
          تطلع في اللعبة
        </label>
        {(!p.image_url || !pin) && <span className="text-sm">{!p.image_url ? "ناقص: الصورة" : "ناقص: المكان على الخريطة"}</span>}
      </div>
    </form>
  );
}
