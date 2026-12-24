"use client";

import { countAr } from "@/lib/room";
import { useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import { type PlayerMeta, type Team, type TeamId, ar } from "@/lib/room";
import HostShell from "./HostShell";

/** توزيع الفرق: يطلع بعد اختيار لعبة فرق. سحب بالماوس أو اللمس، أو ⇄، أو توزيع عشوائي */
/** أقصى طول لاسم الفريق */
const NAME_MAX = 16;

export default function TeamSetup({
  code,
  gameTitle,
  players,
  teams,
  presenter,
  minPerTeam = 1,
  onRename,
  onMove,
  onShuffle,
  onStart,
  onBack,
}: {
  code: string;
  gameTitle: string;
  players: PlayerMeta[];
  teams: Team[];
  /** المقدّم لحاله: ما يدخل أي فريق */
  presenter: PlayerMeta | null;
  minPerTeam?: number;
  onRename: (id: TeamId, name: string) => void;
  onMove: (playerId: string, team: TeamId) => void;
  onShuffle: () => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const [drag, setDrag] = useState<{
    id: string;
    label: string;
    x: number;
    y: number;
  } | null>(null);
  const [over, setOver] = useState<TeamId | null>(null);
  const dragging = drag?.id ?? null;
  const overRef = useRef<TeamId | null>(null);
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  useEffect(() => {
    if (!dragging) return;
    const teamAt = (x: number, y: number) =>
      ((
        document
          .elementFromPoint(x, y)
          ?.closest("[data-team]") as HTMLElement | null
      )?.dataset.team as TeamId | undefined) ?? null;
    const move = (e: PointerEvent) => {
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
      const t = teamAt(e.clientX, e.clientY);
      overRef.current = t;
      setOver(t);
    };
    const up = (e: PointerEvent) => {
      const t = teamAt(e.clientX, e.clientY) ?? overRef.current;
      if (t) onMoveRef.current(dragging, t);
      overRef.current = null;
      setOver(null);
      setDrag(null);
    };
    const cancel = () => {
      overRef.current = null;
      setOver(null);
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [dragging]);

  const byTeam = (id: TeamId) => players.filter((p) => p.team === id);
  const short = (["a", "b"] as TeamId[]).filter(
    (t) => byTeam(t).length < minPerTeam,
  );
  const canStart = short.length === 0;

  return (
    <HostShell title={`👥 وزّعوا الفرق – ${gameTitle}`} code={code}>
      <div className="anim-in flex flex-1 flex-wrap gap-8">
        <section className="flex min-w-[300px] flex-1 flex-col gap-3">
          <span className="text-[17px] font-medium">
            ✋ اسحبوا الأسامي بين الفريقين، أو اضغطوا ⇄. واضغطوا على اسم الفريق
            تغيّرونه
          </span>
          {presenter && (
            <span className="self-start rounded-full bg-coffee px-5 py-2 text-[17px] font-medium text-paper">
              🎤 {presenter.emoji} {presenter.name} المقدّم: يدير اللعبة من
              جواله، ومو مع أي فريق
            </span>
          )}
          <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
            {teams.map((t) => (
              <div
                key={t.id}
                data-team={t.id}
                className={`flex flex-col gap-3 rounded-[28px] p-5 transition ${t.id === "a" ? "bg-saffron" : "bg-mint"} ${over === t.id ? "scale-[1.02] ring-[4px] ring-coffee" : ""}`}
              >
                <label className="flex items-center gap-2 font-display text-[34px]">
                  <span>{t.emoji}</span>
                  <input
                    aria-label={`اسم الفريق ${t.name}`}
                    value={t.name}
                    onChange={(e) => onRename(t.id, e.target.value.replace(/^\s+/, ""))}
                    onBlur={() => onRename(t.id, t.name.trim().replace(/\s+/g, " ") || (t.id === "a" ? "الصقور" : "النمور"))}
                    className="w-full min-w-0 rounded-xl bg-transparent px-1 outline-none hover:bg-white/40 focus:bg-white/60"
                    maxLength={NAME_MAX}
                  />
                  <span aria-hidden className="text-xl opacity-60">
                    ✏️
                  </span>
                </label>
                {t.name.length >= NAME_MAX - 4 && (
                  <span className="-mt-2 text-[14px] opacity-70">
                    {t.name.length >= NAME_MAX
                      ? `وصلت الحد (${ar(NAME_MAX)} حرف)`
                      : `باقي ${countAr(NAME_MAX - t.name.length, ["حرف واحد", "حرفين", "حروف", "حرف"])}`}
                  </span>
                )}
                {byTeam(t.id).length === 0 && (
                  <span className="rounded-2xl border-[3px] border-dashed border-coffee/30 px-4 py-6 text-center text-[17px] opacity-80">
                    {dragging
                      ? "حطّه هنا 👇"
                      : "⏳ ما فيه أحد… اسحبوا لاعب لهنا"}
                  </span>
                )}
                {byTeam(t.id).map((p, i) => (
                  <span
                    key={p.id}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).closest("button")) return;
                      e.preventDefault();
                      setDrag({
                        id: p.id,
                        label: `${p.emoji} ${p.name}`,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    className={`flex cursor-grab touch-none select-none items-center gap-2 self-start rounded-2xl bg-paper px-4 py-2.5 text-xl font-medium active:cursor-grabbing ${dragging === p.id ? "opacity-40" : ""} ${i % 2 ? "rotate-[1.5deg]" : "-rotate-[1.5deg]"}`}
                  >
                    <span aria-hidden className="text-base opacity-40">
                      ⠿
                    </span>
                    {p.emoji} {p.name}
                    <button
                      type="button"
                      onClick={() => onMove(p.id, t.id === "a" ? "b" : "a")}
                      aria-label={`انقل ${p.name} للفريق الثاني`}
                      title="انقله للفريق الثاني"
                      className="ms-1 rounded-full bg-white px-2 text-base hover:bg-sand"
                    >
                      ⇄
                    </button>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </section>

        {drag && (
          <span
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rotate-3 rounded-2xl bg-paper px-4 py-2.5 text-xl font-medium shadow-[0_10px_30px_rgba(59,36,24,0.35)] ring-[3px] ring-coffee"
            style={{ left: drag.x, top: drag.y }}
          >
            {drag.label}
          </span>
        )}

        <section className="hidden flex-[0_0_220px] flex-col items-center justify-end gap-1.5 xl:flex">
          <span className="rotate-3 rounded-[22px_22px_6px_22px] bg-white px-4 py-3 text-[17px] font-medium leading-normal">
            {canStart
              ? "تمام! يلا نبدأ؟ 🔥"
              : `كل فريق يحتاج ${ar(minPerTeam)} على الأقل`}
          </span>
          <Dallool
            mood={canStart ? "happy" : "think"}
            className="h-[224px] w-[190px]"
          />
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={onBack}>
            → رجوع للألعاب
          </button>
          <button
            type="button"
            onClick={onShuffle}
            className="rounded-full bg-white px-5 py-2.5 font-medium"
          >
            🎲 وزّعهم عشوائي
          </button>
        </div>
        <button
          type="button"
          disabled={!canStart}
          onClick={onStart}
          className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
        >
          {canStart
            ? "يلا نبدأ 🎲"
            : `ناقص لاعبين (${ar(minPerTeam)} لكل فريق)`}
        </button>
      </footer>
    </HostShell>
  );
}
