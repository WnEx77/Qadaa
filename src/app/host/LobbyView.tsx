"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import Dallool from "@/components/Dallool";
import type { PlayerMeta } from "@/lib/room";
import { AccountChip } from "@/components/SignInGate";
import HostShell from "./HostShell";
import type { Conn } from "./HostApp";

/** صالة الانتظار: اللاعبين يدخلون بالاسم والوجه بس، والفرق تتحدد بعد اختيار اللعبة */
export default function LobbyView({
  code,
  pin,
  origin,
  conn,
  players,
  presenterId,
  onStart,
  onScreenOnly,
}: {
  code: string;
  pin: string;
  origin: string;
  conn: Conn;
  players: PlayerMeta[];
  presenterId: string | null;
  onStart: () => void;
  onScreenOnly: () => void;
}) {
  const [showPin, setShowPin] = useState(false);
  const joinUrl = `${origin}/join?code=${code}`;
  const canStart = players.length >= 1;

  const newRoom = () => {
    sessionStorage.removeItem("qadaa-host");
    sessionStorage.removeItem("qadaa-host-teams");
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
          {conn === "connecting"
            ? "⏳ نجهّز الغرفة…"
            : conn === "error"
              ? "⚠️ ما اتصلنا"
              : `👥 ${players.length} دخلوا`}
        </span>
      }
    >
      <div className="anim-in flex flex-1 flex-wrap gap-8">
        <section className="flex flex-[0_0_340px] -rotate-[1.5deg] flex-col items-center justify-center gap-3.5 rounded-[32px] bg-white p-6">
          <span className="font-display text-[28px]">📱 امسحوا وادخلوا</span>
          <QRCodeSVG
            value={joinUrl}
            size={200}
            fgColor="#3B2418"
            bgColor="#FFFFFF"
            level="M"
          />
          <span>أو ادخلوا الموقع واكتبوا الكود</span>
          <span
            dir="ltr"
            className="font-display text-[68px] leading-none tracking-[8px] text-shemagh"
          >
            {code}
          </span>
        </section>

        <section className="flex min-w-[300px] flex-1 flex-col gap-4 rounded-[32px] bg-sand p-6">
          <h2 className="font-display text-4xl">👥 اللي دخلوا</h2>
          {players.length === 0 ? (
            <p className="text-xl opacity-80">⏳ بانتظار أول لاعب…</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {players.map((p, i) => (
                <span
                  key={p.id}
                  className={`pop-in rounded-2xl bg-paper px-4 py-2.5 text-2xl font-medium ${i % 2 ? "rotate-[1.5deg]" : "-rotate-[1.5deg]"}`}
                >
                  {p.emoji} {p.name}
                  {p.id === presenterId && (
                    <span className="ms-2 text-sm text-shemagh">🎤 المقدّم</span>
                  )}
                </span>
              ))}
            </div>
          )}
          <p className="mt-auto text-[15px] opacity-80">
            الفرق تنقسم بعد ما تختارون اللعبة، لو كانت لعبة فرق.
          </p>
        </section>

        <section className="hidden flex-[0_0_220px] flex-col items-center justify-end gap-1.5 xl:flex">
          <span className="rotate-3 rounded-[22px_22px_6px_22px] bg-white px-4 py-3 text-[17px] font-medium leading-normal">
            {bubble}
          </span>
          <Dallool
            mood={players.length ? "happy" : "think"}
            className="h-[224px] w-[190px]"
          />
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-[15px]">
          <button
            type="button"
            onClick={() => setShowPin((v) => !v)}
            className="rounded-full bg-white px-4 py-2 font-medium"
          >
            🎤 {showPin ? `رمز المقدّم: ${pin}` : "أبي مقدّم يدير من جواله"}
          </button>
          {showPin && <span>اللي يدخل بهالرمز يصير المقدّم ويشوف الأجوبة.</span>}
          <button type="button" onClick={newRoom} className="underline">
            غرفة جديدة
          </button>
          <AccountChip />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!canStart && (
            <button
              type="button"
              onClick={onScreenOnly}
              title="لوحة التحدي وتوب ١٠ تنلعب بفريقين من الشاشة. ولتجربة أحسن يفضّل كل واحد يدخل بجواله"
              className="flex flex-col items-start rounded-[18px] bg-white px-5 py-2 text-start"
            >
              <span className="font-display text-2xl">
                📺 نلعب من الشاشة بس
              </span>
              <span className="text-sm opacity-75">
                بدون جوالات، لبعض الألعاب
              </span>
            </button>
          )}
          <button
            type="button"
            disabled={!canStart}
            onClick={onStart}
            className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
          >
            {canStart ? "اختاروا اللعبة 🎲" : "ننتظر لاعبين…"}
          </button>
        </div>
      </footer>
    </HostShell>
  );
}
