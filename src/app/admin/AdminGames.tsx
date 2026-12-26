"use client";

import { useCallback, useEffect, useState } from "react";
import Scene from "@/components/Scenes";
import { notifyError, toast } from "@/components/Dialogs";
import { games } from "@/lib/games";
import { BADGES, type Badge, kindOfSlug, sortGames } from "@/lib/game-meta";
import { admin } from "./AdminApp";

type Settings = { hidden: string[]; order: string[]; badges: Record<string, Badge> };

/** تبويب الألعاب: الترتيب، الشارة، والإخفاء. الإدارة تشوف كل شي دايماً */
export default function GamesTab() {
  const [s, setS] = useState<Settings | null>(null);
  const [list, setList] = useState<typeof games>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const load = useCallback(() => {
    admin<Settings>("games-list")
      .then((d) => {
        setS(d);
        setList(sortGames(games, (g) => kindOfSlug(g.slug), d.order));
        setDirty(false);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p className="rounded-2xl bg-rose p-3">{error}</p>;
  if (!s) return <p>لحظة…</p>;

  const toggle = async (kind: string, name: string, hide: boolean) => {
    setBusy(kind);
    try {
      await admin("game-toggle", { kind, hidden: hide });
      setS((x) => x && { ...x, hidden: hide ? [...x.hidden, kind] : x.hidden.filter((k) => k !== kind) });
      toast({ title: hide ? `خفّينا «${name}» عن الناس 🙈` : `«${name}» رجعت للناس 🎉`, mood: hide ? "think" : "wow" });
    } catch (e) {
      notifyError(e);
    }
    setBusy(null);
  };

  const setBadge = async (kind: string, name: string, badge: Badge | null) => {
    setBusy(kind);
    try {
      await admin("game-badge", { kind, badge });
      setS((x) => {
        if (!x) return x;
        const badges = { ...x.badges };
        if (badge) badges[kind] = badge;
        else delete badges[kind];
        return { ...x, badges };
      });
      toast({ title: badge ? `«${name}» صار عليها «${BADGES[badge]}»` : `شلنا الشارة من «${name}»`, mood: "happy" });
    } catch (e) {
      notifyError(e);
    }
    setBusy(null);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    setList((l) => {
      const next = [...l];
      const [g] = next.splice(from, 1);
      next.splice(to, 0, g);
      return next;
    });
    setDirty(true);
  };

  const saveOrder = async () => {
    setBusy("order");
    try {
      await admin("game-order", { order: list.map((g) => kindOfSlug(g.slug)) });
      setDirty(false);
      toast({ title: "انحفظ الترتيب ✅ الرئيسية واختيار الألعاب صاروا كذا", mood: "wow" });
    } catch (e) {
      notifyError(e);
    }
    setBusy(null);
  };

  return (
    <div className="anim-in flex flex-col gap-4">
      <p className="rounded-2xl bg-sand p-4 leading-relaxed">
        <b>الترتيب:</b> اسحب اللعبة أو استخدم الأسهم، وبعدين اضغط «احفظ الترتيب».
        <br />
        <b>الشارة:</b> «جديدة 🆕» تبين إنها نزلت توها. «قريباً ⏳» تطلع للناس بس ما تنفتح لهم (أنت تقدر تجربها).
        <br />
        <b>الإخفاء:</b> اللعبة المخفية ما تطلع للناس أبداً. أنت تشوفها بعلامة 🙈.
      </p>
      <div className="sticky top-2 z-10 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!dirty || busy === "order"}
          onClick={saveOrder}
          className="rounded-[16px] bg-shemagh px-6 py-2.5 font-display text-2xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-40"
        >
          {busy === "order" ? "يحفظ…" : "💾 احفظ الترتيب"}
        </button>
        {dirty && (
          <button type="button" onClick={load} className="rounded-full bg-white px-4 py-2">
            ↩️ رجّع الترتيب المحفوظ
          </button>
        )}
      </div>
      <ol className="flex flex-col gap-2">
        {list.map((g, i) => {
          const kind = kindOfSlug(g.slug);
          const off = s.hidden.includes(kind);
          const badge = s.badges[kind] ?? null;
          return (
            <li
              key={g.slug}
              draggable
              onDragStart={(e) => {
                setDragging(g.slug);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => setDragging(null)}
              onDragOver={(e) => {
                e.preventDefault();
                const from = list.findIndex((x) => x.slug === dragging);
                if (from >= 0 && from !== i) move(from, i);
              }}
              className={`flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 transition ${off ? "opacity-70" : ""} ${dragging === g.slug ? "ring-4 ring-saffron" : ""}`}
            >
              <span className="cursor-grab select-none text-2xl opacity-50" aria-hidden>
                ⠿
              </span>
              <span className="w-7 text-center font-display text-2xl">{(i + 1).toLocaleString("ar-SA")}</span>
              <div className="flex flex-col">
                <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`طلّع ${g.name} فوق`} className="px-2 leading-none disabled:opacity-20">
                  ▲
                </button>
                <button type="button" onClick={() => move(i, i + 1)} disabled={i === list.length - 1} aria-label={`نزّل ${g.name} تحت`} className="px-2 leading-none disabled:opacity-20">
                  ▼
                </button>
              </div>
              <Scene id={g.scene} label={g.name} className={`aspect-[16/10] w-24 shrink-0 rounded-xl ${off ? "grayscale" : ""}`} />
              <div className="flex min-w-[140px] flex-1 flex-col gap-0.5">
                <span className="font-display text-2xl">{g.name}</span>
                <span className="text-sm">
                  {off ? "🙈 مخفية عن الناس" : "👀 ظاهرة للكل"}
                  {badge ? ` – ${BADGES[badge]}` : ""}
                </span>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <span className="sr-only">شارة {g.name}</span>
                <select
                  value={badge ?? ""}
                  disabled={busy === kind}
                  onChange={(e) => setBadge(kind, g.name, (e.target.value || null) as Badge | null)}
                  className="rounded-full bg-sand px-3 py-2"
                >
                  <option value="">بدون شارة</option>
                  <option value="new">{BADGES.new}</option>
                  <option value="soon">{BADGES.soon}</option>
                </select>
              </label>
              <button
                type="button"
                role="switch"
                aria-checked={!off}
                aria-label={`${g.name}: ${off ? "مخفية" : "ظاهرة"}`}
                disabled={busy === kind}
                onClick={() => toggle(kind, g.name, !off)}
                className={`relative h-9 w-16 shrink-0 rounded-full transition disabled:opacity-50 ${off ? "bg-coffee/25" : "bg-cardamom"}`}
              >
                <span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${off ? "start-1" : "start-8"}`} />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type BannerRow = { text: string; tone: "info" | "party" | "warn"; link: string; on: boolean };
const TONE_LABEL: Record<BannerRow["tone"], string> = { info: "☕ عادي (بني)", party: "🎉 خبر حلو (أصفر)", warn: "⚠️ تنبيه (أحمر)" };
const TONE_CLS: Record<BannerRow["tone"], string> = {
  info: "bg-coffee text-paper",
  party: "bg-saffron text-coffee",
  warn: "bg-shemagh text-white",
};

/** الإعلان أعلى الموقع: يطلع للكل بدون نشر جديد */
export function BannerEditor() {
  const [b, setB] = useState<BannerRow | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    admin<{ banner: Partial<BannerRow> | null }>("banner-get")
      .then((d) =>
        setB({ text: d.banner?.text ?? "", tone: d.banner?.tone ?? "party", link: d.banner?.link ?? "", on: d.banner?.on ?? false }),
      )
      .catch(notifyError);
  }, []);
  if (!b) return null;
  const save = async (on: boolean) => {
    setBusy(true);
    try {
      await admin("banner-save", { banner: { ...b, on } });
      setB({ ...b, on });
      toast({ title: on ? "الإعلان صار يطلع للكل 📣" : "شلنا الإعلان", mood: on ? "wow" : "happy" });
    } catch (e) {
      notifyError(e);
    }
    setBusy(false);
  };
  const input = "w-full rounded-[14px] bg-white px-4 py-2.5 ring-2 ring-coffee/10 focus:ring-coffee/40 focus:outline-none";
  return (
    <section id="banner" className="anim-in flex flex-col gap-3 rounded-[24px] bg-sand p-4">
      <h2 className="font-display text-3xl">📣 إعلان أعلى الموقع</h2>
      <p className="leading-relaxed">
        يطلع شريط فوق كل صفحات الموقع وفي صفحة اختيار اللعبة على التلفزيون، وما يطلع وقت اللعب ولا على جوالات اللاعبين. اللي يسكّره
        ما يرجع يشوفه، إلا لو غيّرت النص.
      </p>
      <label className="flex flex-col gap-1">
        <span className="font-medium">النص</span>
        <input value={b.text} maxLength={200} onChange={(e) => setB({ ...b, text: e.target.value })} className={input} placeholder="مثلاً: لعبة جديدة نزلت! جربوا «خمّنها» 🔢" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium">اللون</span>
          <select value={b.tone} onChange={(e) => setB({ ...b, tone: e.target.value as BannerRow["tone"] })} className={input}>
            {(Object.keys(TONE_LABEL) as BannerRow["tone"][]).map((t) => (
              <option key={t} value={t}>
                {TONE_LABEL[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">رابط (اختياري)</span>
          <input value={b.link} dir="ltr" onChange={(e) => setB({ ...b, link: e.target.value })} className={input} placeholder="/daily أو https://…" />
        </label>
      </div>
      {b.text && (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">كذا بيطلع:</span>
          <div className={`flex items-center gap-3 rounded-[14px] px-4 py-2.5 text-center ${TONE_CLS[b.tone]}`}>
            <span className="flex-1 font-medium">
              {b.text}
              {b.link && <b className="underline underline-offset-4"> شوف ←</b>}
            </span>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20">✕</span>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !b.text.trim()}
          onClick={() => save(true)}
          className="rounded-[16px] bg-shemagh px-6 py-2.5 font-display text-2xl text-white shadow-[0_4px_0_var(--color-shemagh-dark)] disabled:opacity-40"
        >
          {b.on ? "💾 حدّث الإعلان" : "📣 انشر الإعلان"}
        </button>
        {b.on && (
          <button type="button" disabled={busy} onClick={() => save(false)} className="rounded-full bg-white px-4 py-2">
            🙈 شيل الإعلان
          </button>
        )}
        <span className="text-sm">{b.on ? "🟢 شغّال الحين" : "⚪ مو شغّال"}</span>
      </div>
    </section>
  );
}
