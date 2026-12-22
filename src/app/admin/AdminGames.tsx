"use client";

import { useCallback, useEffect, useState } from "react";
import Scene from "@/components/Scenes";
import { notifyError, toast } from "@/components/Dialogs";
import { games } from "@/lib/games";
import { admin } from "./AdminApp";

const SLUG_TO_KIND: Record<string, string> = { "challenge-board": "board", "no-word": "taboo" };
const kindOf = (slug: string) => SLUG_TO_KIND[slug] ?? slug;

/** تبويب الألعاب: إخفاء لعبة عن الناس أو إظهارها. الإدارة تشوف كل شي دايماً */
export default function GamesTab() {
  const [hidden, setHidden] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    admin<{ hidden: string[] }>("games-list")
      .then((d) => setHidden(d.hidden))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  if (error) return <p className="rounded-2xl bg-rose p-3">{error}</p>;
  if (!hidden) return <p>لحظة…</p>;

  const toggle = async (kind: string, name: string, hide: boolean) => {
    setBusy(kind);
    try {
      await admin("game-toggle", { kind, hidden: hide });
      setHidden((h) => (hide ? [...(h ?? []), kind] : (h ?? []).filter((k) => k !== kind)));
      toast({ title: hide ? `خفّينا «${name}» عن الناس 🙈` : `«${name}» رجعت للناس 🎉`, mood: hide ? "think" : "wow" });
    } catch (e) {
      notifyError(e);
    }
    setBusy(null);
  };

  return (
    <div className="anim-in flex flex-col gap-4">
      <p className="rounded-2xl bg-sand p-4 leading-relaxed">
        اللعبة المخفية ما تطلع في الصفحة الرئيسية ولا في اختيار الألعاب للناس. أنت تشوفها دايماً بعلامة 🙈 عشان تجربها،
        ولوحة التجربة تشتغل عليها عادي.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {games.map((g) => {
          const kind = kindOf(g.slug);
          const off = hidden.includes(kind);
          return (
            <div
              key={g.slug}
              className={`flex items-center gap-3 rounded-2xl p-3 transition ${off ? "bg-white opacity-70" : "bg-white"}`}
            >
              <Scene id={g.scene} label={g.name} className={`aspect-[16/10] w-28 shrink-0 rounded-xl ${off ? "grayscale" : ""}`} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-display text-2xl">{g.name}</span>
                <span className="text-sm">{off ? "🙈 مخفية عن الناس" : "👀 ظاهرة للكل"}</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!off}
                aria-label={`${g.name}: ${off ? "مخفية" : "ظاهرة"}`}
                disabled={busy === kind}
                onClick={() => toggle(kind, g.name, !off)}
                className={`relative h-9 w-16 shrink-0 rounded-full transition disabled:opacity-50 ${off ? "bg-coffee/25" : "bg-cardamom"}`}
              >
                <span
                  className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${off ? "start-1" : "start-8"}`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
