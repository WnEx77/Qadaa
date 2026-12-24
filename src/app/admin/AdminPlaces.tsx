"use client";

import { useState } from "react";
import { notifyError, toast } from "@/components/Dialogs";
import { hoodDistractors } from "@/lib/riyadh";
import { admin } from "./AdminApp";

type Place = { id: string; name: string; address: string; kind: string; hood: string | null; photos: number; used: boolean };
type Photo = { uri: string; author: string; authorUri: string | null };

const IDEAS = ["مطاعم برجر", "كافيهات مختصة", "مطاعم شعبية", "مخابز", "مطاعم مندي", "حلويات", "مطاعم آسيوية", "كافيهات بالشمال"];
const DIFF = ["", "سهل", "متوسط", "صعب"];

/** تبويب «أماكن الرياض»: تدوّر مكان بقوقل، تختار صورة، ويطلع سؤال «في أي حي؟» */
export default function PlacesTab() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [open, setOpen] = useState<Place | null>(null);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const [wrongs, setWrongs] = useState(["", "", ""]);
  const [difficulty, setDifficulty] = useState(2);
  const [added, setAdded] = useState(0);
  const [next, setNext] = useState(1);

  const search = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setQ(t);
    setBusy(true);
    setOpen(null);
    admin<{ places: Place[]; next: number }>("places-search", { q: `${t} الرياض` })
      .then((d) => {
        setPlaces(d.places);
        setNext(d.next);
      })
      .catch(notifyError)
      .finally(() => setBusy(false));
  };

  const openPlace = (p: Place) => {
    setOpen(p);
    setPhotos(null);
    setPick(null);
    setAnswer(p.hood ?? "");
    setWrongs(p.hood ? hoodDistractors(p.hood) : ["", "", ""]);
    admin<{ photos: Photo[] }>("place-photos", { id: p.id })
      .then((d) => setPhotos(d.photos))
      .catch(notifyError);
  };

  const save = () => {
    if (!open || pick === null) return;
    const num = next.toLocaleString("ar-SA-u-nu-arab");
    admin("q-add", {
      question: {
        category: "riyadh-landmarks",
        difficulty,
        question: `📍 المكان رقم ${num}: في أي حي؟`,
        answer,
        wrong1: wrongs[0],
        wrong2: wrongs[1],
        wrong3: wrongs[2],
        hint: open.kind || null,
        image_url: `gplace:${open.id}#${pick}`,
        source: `Google Maps: ${open.name}`.slice(0, 100),
      },
    })
      .then(() => {
        toast({ title: `انضاف ✅ ${open.name}`, mood: "happy" });
        setAdded((n) => n + 1);
        setNext((n) => n + 1);
        setPlaces((ps) => ps?.map((p) => (p.id === open.id ? { ...p, used: true } : p)) ?? null);
        setOpen(null);
      })
      .catch(notifyError);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/70">
        دوّر مكان في الرياض، اختر صورة واضحة ما يبان فيها اسم المكان، وتأكد من الحي. السؤال ينضاف لفئة «معالم الرياض».
        الصور ما تنحفظ عندنا: تنجاب من قوقل وقت اللعب ومعها اسم صاحبها.
        {added > 0 && <b> أضفت {added} الحين.</b>}
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search(q);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="مثلاً: مطاعم برجر" className="flex-1 rounded-full bg-white px-4 py-2" />
        <button disabled={busy} className="rounded-full bg-saffron px-5 py-2 font-bold">
          {busy ? "…" : "دوّر"}
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {IDEAS.map((i) => (
          <button key={i} onClick={() => search(i)} className="rounded-full bg-sand px-3 py-1 text-sm">
            {i}
          </button>
        ))}
      </div>

      {places && !open && (
        <ul className="space-y-2">
          {places.length === 0 && <li>ما لقيت شي</li>}
          {places.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => openPlace(p)}
                disabled={p.photos === 0}
                className="w-full rounded-2xl bg-white p-3 text-start disabled:opacity-50"
              >
                <b>{p.name}</b> <span className="text-sm text-ink/60">{p.kind}</span>
                {p.used && <span className="ms-2 rounded-full bg-mint px-2 text-xs">مضاف</span>}
                <div className="text-sm">
                  الحي: <b>{p.hood ?? "ما لقيته"}</b> · {p.photos} صور
                </div>
                <div className="text-xs text-ink/50">{p.address}</div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="space-y-3 rounded-3xl bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">{open.name}</h3>
            <button onClick={() => setOpen(null)} className="rounded-full bg-sand px-3 py-1 text-sm">
              → رجوع
            </button>
          </div>
          {!photos && <p>نجيب الصور…</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {photos?.map((ph, i) => (
              <button
                key={ph.uri}
                onClick={() => setPick(i)}
                className={`overflow-hidden rounded-xl border-4 ${pick === i ? "border-saffron" : "border-transparent"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.uri} alt="" referrerPolicy="no-referrer" className="aspect-[4/3] w-full object-cover" />
                <span className="block truncate text-[10px] text-ink/60">📷 {ph.author} · Google Maps</span>
              </button>
            ))}
          </div>
          <label className="block">
            الحي (الجواب الصح)
            <input value={answer} onChange={(e) => setAnswer(e.target.value)} className="mt-1 w-full rounded-full bg-sand px-4 py-2" />
          </label>
          <div className="flex flex-wrap items-end gap-2">
            {wrongs.map((w, i) => (
              <label key={i} className="flex-1">
                غلط {i + 1}
                <input
                  value={w}
                  onChange={(e) => setWrongs((ws) => ws.map((x, j) => (j === i ? e.target.value : x)))}
                  className="mt-1 w-full rounded-full bg-sand px-4 py-2"
                />
              </label>
            ))}
            <button onClick={() => setWrongs(hoodDistractors(answer))} className="rounded-full bg-sand px-3 py-2" title="غيّر الخيارات">
              🔀
            </button>
          </div>
          <div className="flex gap-2">
            {[1, 2, 3].map((d) => (
              <button key={d} onClick={() => setDifficulty(d)} className={`rounded-full px-4 py-1 ${difficulty === d ? "bg-saffron font-bold" : "bg-sand"}`}>
                {DIFF[d]}
              </button>
            ))}
          </div>
          <button
            onClick={save}
            disabled={pick === null || !answer || wrongs.some((w) => !w)}
            className="w-full rounded-full bg-shemagh py-3 font-bold text-white disabled:opacity-40"
          >
            {pick === null ? "اختر صورة" : "أضف السؤال"}
          </button>
        </div>
      )}
    </div>
  );
}
