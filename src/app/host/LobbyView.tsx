"use client";

import { countAr, PLAYERS } from "@/lib/room";
import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import Dallool from "@/components/Dallool";
import { type PlayerMeta, ar } from "@/lib/room";
import { AccountChip } from "@/components/SignInGate";
import HostShell from "./HostShell";
import type { Conn } from "./HostApp";

const ICONS = {
  tv: (
    <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 21h8M12 17v4" />
  ),
  mic: (
    <path d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v4" />
  ),
  refresh: <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />,
  arrow: <path d="M19 12H5M11 6l-6 6 6 6" />,
};
function Icon({
  name,
  size = 20,
}: {
  name: keyof typeof ICONS;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

const ghost =
  "flex h-12 items-center gap-2 rounded-full border-2 border-[#E8D7BD] px-5 text-[17px] font-medium transition hover:bg-white";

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
  const [askScreen, setAskScreen] = useState(false);
  const joinUrl = `${origin}/join?code=${code}`;
  const host = origin.replace(/^https?:\/\//, "");
  const canStart = players.length >= 1;
  // «بوب» لما أحد يدخل
  const countRef = useRef(players.length);
  useEffect(() => {
    if (players.length > countRef.current) sfx.pop();
    countRef.current = players.length;
  }, [players.length]);

  const newRoom = () => {
    sessionStorage.removeItem("qadaa-host");
    sessionStorage.removeItem("qadaa-host-teams");
    window.location.reload();
  };

  const bubble =
    conn === "error"
      ? "النت فيه شي 😅 حدّث الصفحة"
      : conn === "connecting"
        ? "نجهّز الغرفة…"
        : players.length === 0
          ? "امسحوا الباركود وتعالوا!"
          : players.length === 1
            ? `هلا ${players[0].name}! ننتظر الباقين`
            : `${countAr(players.length, PLAYERS)}! جاهزين؟`;

  return (
    <HostShell title="" right={<AccountChip />}>
      <div className="anim-in flex flex-1 flex-col items-center justify-between gap-8 pb-2">
        {/* بطاقة الدخول */}
        <div className="relative w-full max-w-[1080px]">
          <section className="flex flex-wrap items-center justify-center gap-x-9 gap-y-5 rounded-[36px] bg-white px-10 py-7">
            {/* الباركود دايم على أبيض مع حاشية، حتى في الوضع الداكن، عشان الكاميرا تقراه */}
            <div className="flex-none rounded-[20px] bg-[#fff] p-3">
              <QRCodeSVG value={joinUrl} size={180} fgColor="#3B2418" bgColor="#FFFFFF" level="M" />
            </div>
            <div className="hidden w-0.5 self-stretch bg-sand md:block" />
            <div className="flex min-w-[340px] flex-1 flex-col gap-3">
              <h1 className="whitespace-nowrap font-display text-[40px] leading-tight">
                ادخلوا من جوالاتكم
              </h1>
              <p className="text-[19px] leading-relaxed text-coffee/75">
                امسحوا الباركود بكاميرا الجوال
                <br />
                أو افتحوا{" "}
                <b dir="ltr" className="text-coffee">
                  {host}
                </b>{" "}
                واكتبوا الكود
              </p>
            </div>
            <div className="flex flex-none flex-col items-center gap-1">
              <span className="text-[15px] font-medium text-coffee/75">
                كود الغرفة
              </span>
              <span
                dir="ltr"
                className="font-display text-[108px] leading-none tracking-[8px] text-shemagh"
              >
                {code}
              </span>
            </div>
          </section>
          <div className="pointer-events-none absolute bottom-0 left-[-150px] hidden w-[140px] flex-col items-center gap-1 min-[1400px]:flex">
            <span className="rounded-[20px_20px_20px_6px] bg-coffee text-center px-3.5 py-2 text-[15px] font-medium text-paper">
              {bubble}
            </span>
            <Dallool
              mood={players.length ? "happy" : "think"}
              className="h-[156px] w-[132px]"
            />
          </div>
        </div>

        {/* اللاعبين */}
        <section className="flex flex-col items-center gap-4">
          <h2 className="flex items-center gap-3 font-display text-[30px] leading-tight">
            اللي دخلوا
            {/* الصفر العربي «٠» يبان نقطة، فما نعرض العدد إلا لو فيه أحد */}
            {players.length > 0 && (
              <span className="rounded-full bg-white px-3.5 py-1 font-sans text-lg font-bold">
                {ar(players.length)}
              </span>
            )}
          </h2>
          {players.length === 0 ? (
            <p className="text-xl text-coffee/70">ننتظر أول لاعب…</p>
          ) : (
            <div className="flex max-w-[1080px] flex-wrap justify-center gap-x-6 gap-y-4">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="drop-in flex w-24 flex-col items-center gap-2"
                >
                  <div className="relative grid h-[88px] w-[88px] place-items-center rounded-full bg-white text-[44px] shadow-[0_4px_0_var(--color-sand)]">
                    {p.emoji}
                    {p.id === presenterId && (
                      <span className="absolute -bottom-1.5 rounded-full bg-shemagh px-2 py-0.5 text-xs font-bold text-white">
                        المقدّم
                      </span>
                    )}
                  </div>
                  <span className="max-w-full truncate text-[19px] font-medium">
                    {p.name}
                  </span>
                </div>
              ))}
            </div>
          )}
          <p className="text-[15px] text-coffee/70">
            الفرق تنقسم بعد ما تختارون اللعبة، لو كانت لعبة فرق.
          </p>
        </section>

        {/* الأزرار */}
        <section className="flex w-full flex-col items-center gap-4">
          <button
            type="button"
            disabled={!canStart}
            onClick={onStart}
            className={`flex h-[72px] w-full max-w-[440px] items-center justify-center gap-3 rounded-[20px] font-display text-3xl transition ${
              canStart
                ? "bg-shemagh text-white shadow-[0_6px_0_var(--color-shemagh-dark)] active:translate-y-1 active:shadow-none"
                : "cursor-default bg-sand text-coffee/55"
            }`}
          >
            {canStart ? (
              <>
                اختاروا اللعبة <Icon name="arrow" size={26} />
              </>
            ) : (
              "ننتظر لاعبين…"
            )}
          </button>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setAskScreen(true)}
              className={ghost}
            >
              <Icon name="tv" /> نلعب من الشاشة بس
            </button>
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-expanded={showPin}
              className={ghost}
            >
              <Icon name="mic" />{" "}
              {showPin ? (
                <>
                  رمز المقدّم: <b dir="ltr">{pin}</b>
                </>
              ) : (
                "مقدّم يدير من جواله"
              )}
            </button>
            <button type="button" onClick={newRoom} className={ghost}>
              <Icon name="refresh" /> غرفة جديدة
            </button>
          </div>
          {showPin && (
            <p className="text-[15px] text-coffee/75">
              اللي يدخل بهالرمز بدل كود الغرفة يصير المقدّم: يشوف الأجوبة ويحكم.
            </p>
          )}
        </section>
      </div>

      {askScreen && (
        <ScreenOnlyConfirm
          onCancel={() => setAskScreen(false)}
          onConfirm={onScreenOnly}
        />
      )}
    </HostShell>
  );
}

/** تأكيد «الشاشة بس»: نذكّرهم إن الجوالات أحلى */
function ScreenOnlyConfirm({
  onCancel,
  onConfirm,
}: {
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-coffee/60 p-6"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="screen-only-title"
        className="pop-in flex w-full max-w-[520px] flex-col items-center gap-4 rounded-[32px] bg-paper p-8 text-center shadow-xl"
      >
        <Dallool mood="think" className="h-[150px] w-[128px]" />
        <h2 id="screen-only-title" className="font-display text-4xl">
          متأكد؟
        </h2>
        <p className="text-xl leading-relaxed">
          ادخلوا من جوالاتكم، تصير أحلى 📱
        </p>
        <p className="text-[15px] text-coffee/70">
          من الشاشة بس تقدرون تلعبون لوحة التحدي وتوب ١٠ بفريقين.
        </p>
        <div className="flex w-full flex-wrap justify-center gap-3">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="rounded-[18px] bg-cardamom px-7 py-3 font-display text-2xl text-white"
          >
            ندخل بالجوالات 📱
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-[18px] bg-white px-7 py-3 font-display text-2xl ring-2 ring-coffee/20"
          >
            نلعب من الشاشة بس
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
