"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Dallool from "@/components/Dallool";
import type { PlayerMeta, Team, TeamId } from "@/lib/room";
import HostShell from "./HostShell";
import type { Conn } from "./HostApp";

export default function LobbyView({
  code,
  pin,
  origin,
  conn,
  players,
  teams,
  presenterId,
  onRename,
  onMove,
  onStart,
}: {
  code: string;
  pin: string;
  origin: string;
  conn: Conn;
  players: PlayerMeta[];
  teams: Team[];
  presenterId: string | null;
  onRename: (id: TeamId, name: string) => void;
  onMove: (playerId: string, team: TeamId) => void;
  onStart: () => void;
}) {
  const [showPin, setShowPin] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<TeamId | null>(null);
  const joinUrl = `${origin}/join?code=${code}`;
  const byTeam = (id: TeamId) => players.filter((p) => p.team === id);
  const canStart = players.length >= 1;

  const newRoom = () => {
    sessionStorage.removeItem("qadaa-host");
    window.location.reload();
  };

  const bubble =
    conn === "error"
      ? "النت فيه شي 😅 جرّب تحدّث الصفحة"
      : players.length === 0
        ? "امسحوا الباركود وتعالوا! 📱"
        : players.length === 1
          ? `هلا ${players[0].name}! ننتظر الباقين`
          : `${players.length} لاعبين! جاهزين؟ 🔥`;

  return (
    <HostShell
      title="🎮 غرفة جديدة"
      right={
        <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
          {conn === "connecting" ? "⏳ نجهّز الغرفة…" : conn === "error" ? "⚠️ ما اتصلنا" : `👥 ${players.length} دخلوا`}
        </span>
      }
    >
      <div className="flex flex-1 flex-wrap gap-8">
        <section className="flex flex-[0_0_340px] -rotate-[1.5deg] flex-col items-center justify-center gap-3.5 rounded-[32px] bg-white p-6">
          <span className="font-display text-[28px]">📱 امسحوا وادخلوا</span>
          <QRCodeSVG value={joinUrl} size={200} fgColor="#3B2418" bgColor="#FFFFFF" level="M" />
          <span>أو ادخلوا الموقع واكتبوا الكود</span>
          <span dir="ltr" className="font-display text-[68px] leading-none tracking-[8px] text-shemagh">
            {code}
          </span>
        </section>

        <section className="flex min-w-[300px] flex-1 flex-col gap-3">
          <span className="text-[15px] font-medium">
            ✋ اسحبوا الأسامي بين الفريقين، واضغطوا على اسم الفريق تغيّرونه
          </span>
          <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
            {teams.map((t) => (
              <div
                key={t.id}
                onDragOver={(e) => {
                  if (!dragging) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (over !== t.id) setOver(t.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || dragging;
                  if (id) onMove(id, t.id);
                  setDragging(null);
                  setOver(null);
                }}
                className={`flex flex-col gap-3 rounded-[28px] p-5 transition ${t.id === "a" ? "bg-saffron" : "bg-mint"} ${over === t.id ? "scale-[1.02] ring-[4px] ring-coffee" : ""}`}
              >
                <label className="flex items-center gap-2 font-display text-[34px]">
                  <span>{t.emoji}</span>
                  <input
                    aria-label={`اسم الفريق ${t.name}`}
                    value={t.name}
                    onChange={(e) => onRename(t.id, e.target.value)}
                    className="w-full min-w-0 rounded-xl bg-transparent px-1 outline-none hover:bg-white/40 focus:bg-white/60"
                    maxLength={16}
                  />
                  <span aria-hidden className="text-xl opacity-60">✏️</span>
                </label>
                {byTeam(t.id).length === 0 && (
                  <span className="rounded-2xl border-[3px] border-dashed border-coffee/30 px-4 py-6 text-center text-[17px] opacity-80">
                    {dragging ? "حطّه هنا 👇" : "⏳ ما فيه أحد… اسحبوا لاعب لهنا"}
                  </span>
                )}
                {byTeam(t.id).map((p, i) => (
                  <span
                    key={p.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", p.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDragging(p.id);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    className={`flex cursor-grab items-center gap-2 self-start rounded-2xl bg-paper px-4 py-2.5 text-xl font-medium active:cursor-grabbing ${dragging === p.id ? "opacity-40" : ""} ${i % 2 ? "rotate-[1.5deg]" : "-rotate-[1.5deg]"}`}
                  >
                    <span aria-hidden className="text-base opacity-40">⠿</span>
                    {p.emoji} {p.name}
                    {p.id === presenterId && <span className="text-sm text-shemagh">🎤 المقدّم</span>}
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

        <section className="hidden flex-[0_0_220px] flex-col items-center justify-end gap-1.5 xl:flex">
          <span className="rotate-3 rounded-[22px_22px_6px_22px] bg-white px-4 py-3 text-[17px] font-medium leading-normal">
            {bubble}
          </span>
          <Dallool mood={players.length ? "happy" : "think"} className="h-[224px] w-[190px]" />
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-[15px]">
          <button type="button" onClick={() => setShowPin((v) => !v)} className="rounded-full bg-white px-4 py-2 font-medium">
            🎤 {showPin ? `رمز المقدّم: ${pin}` : "أبي مقدّم يدير من جواله"}
          </button>
          {showPin && <span>اللي يدخل بهالرمز يصير المقدّم ويشوف الأجوبة.</span>}
          <button type="button" onClick={newRoom} className="underline">
            غرفة جديدة
          </button>
        </div>
        <button
          type="button"
          disabled={!canStart}
          onClick={onStart}
          className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
        >
          {canStart ? "اختاروا اللعبة 🎲" : "ننتظر لاعبين…"}
        </button>
      </footer>
    </HostShell>
  );
}
