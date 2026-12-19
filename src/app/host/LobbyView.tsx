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
  onStart: () => void;
}) {
  const [showPin, setShowPin] = useState(false);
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

        <section className="grid min-w-[300px] flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
          {teams.map((t) => (
            <div key={t.id} className={`flex flex-col gap-3 rounded-[28px] p-5 ${t.id === "a" ? "bg-saffron" : "bg-mint"}`}>
              <label className="flex items-center gap-2 font-display text-[34px]">
                <span>{t.emoji}</span>
                <input
                  aria-label={`اسم الفريق ${t.name}`}
                  value={t.name}
                  onChange={(e) => onRename(t.id, e.target.value)}
                  className="w-full min-w-0 bg-transparent outline-none focus:underline"
                  maxLength={16}
                />
              </label>
              {byTeam(t.id).length === 0 && <span className="text-[17px] opacity-80">⏳ بانتظار لاعبين…</span>}
              {byTeam(t.id).map((p, i) => (
                <span
                  key={p.id}
                  className={`self-start rounded-2xl bg-paper px-4 py-2.5 text-xl font-medium ${i % 2 ? "rotate-[1.5deg]" : "-rotate-[1.5deg]"}`}
                >
                  {p.emoji} {p.name}
                  {p.id === presenterId && <span className="ms-2 text-sm text-shemagh">🎤 المقدّم</span>}
                </span>
              ))}
            </div>
          ))}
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
