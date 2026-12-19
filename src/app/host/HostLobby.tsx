"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import {
  DEFAULT_TEAMS,
  type Meta,
  type PlayerMeta,
  type RoomState,
  type Team,
  channelName,
  deviceId,
  flattenPresence,
  randomDigits,
  supabase,
} from "@/lib/room";

type Conn = "connecting" | "live" | "error";

/** رمز الغرفة ورمز المقدّم: ينحفظون للتبويب عشان التحديث ما يغيّرهم */
function loadOrCreateRoom() {
  const saved = sessionStorage.getItem("qadaa-host");
  if (saved) return JSON.parse(saved) as { code: string; pin: string };
  const fresh = { code: randomDigits(4), pin: randomDigits(4) };
  sessionStorage.setItem("qadaa-host", JSON.stringify(fresh));
  return fresh;
}

export default function HostLobby() {
  use(browser("رمز الغرفة ينولد وينحفظ في المتصفح."));
  const [{ code, pin }] = useState(loadOrCreateRoom);
  const [origin] = useState(() => window.location.origin);
  const [showPin, setShowPin] = useState(false);
  const [conn, setConn] = useState<Conn>("connecting");
  const [players, setPlayers] = useState<PlayerMeta[]>([]);
  const [teams, setTeams] = useState<Team[]>(DEFAULT_TEAMS);
  const [status, setStatus] = useState<RoomState["status"]>("lobby");
  const channelRef = useRef<RealtimeChannel | null>(null);

  const presenterId = useMemo(
    () => players.find((p) => pin && p.pin === pin)?.id ?? null,
    [players, pin],
  );

  const roomState: RoomState = useMemo(
    () => ({ status, teams, presenterId }),
    [status, teams, presenterId],
  );
  const roomStateRef = useRef(roomState);
  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  const broadcast = useCallback((state: RoomState) => {
    channelRef.current?.send({ type: "broadcast", event: "room", payload: state });
  }, []);

  // الاتصال بالغرفة
  useEffect(() => {
    const ch = supabase().channel(channelName(code), {
      config: { presence: { key: "host" }, broadcast: { self: false } },
    });
    channelRef.current = ch;

    ch.on("presence", { event: "sync" }, () => {
      const all = flattenPresence(ch.presenceState<Meta>() as unknown as Record<string, Meta[]>);
      setPlayers(all.filter((m): m is PlayerMeta => m.role === "player"));
    })
      .on("presence", { event: "join" }, () => broadcast(roomStateRef.current))
      .on("broadcast", { event: "hello" }, () => broadcast(roomStateRef.current))
      .subscribe(async (s) => {
        if (s === "SUBSCRIBED") {
          await ch.track({ role: "host", id: deviceId() } satisfies Meta);
          setConn("live");
          broadcast(roomStateRef.current);
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
          setConn("error");
        }
      });

    return () => {
      ch.unsubscribe();
      channelRef.current = null;
    };
  }, [code, broadcast]);

  // كل ما تغيّرت حالة الغرفة، نرسلها للجوالات
  useEffect(() => {
    if (conn === "live") broadcast(roomState);
  }, [roomState, conn, broadcast]);

  const joinUrl = code && origin ? `${origin}/join?code=${code}` : "";
  const byTeam = (id: Team["id"]) => players.filter((p) => p.team === id);
  const canStart = players.length >= 2;

  const renameTeam = (id: Team["id"], name: string) =>
    setTeams((t) => t.map((x) => (x.id === id ? { ...x, name } : x)));

  const newRoom = () => {
    sessionStorage.removeItem("qadaa-host");
    window.location.reload();
  };

  const bubble =
    conn === "error"
      ? "النت فيه شي 😅 جرّب تحدّث الصفحة"
      : status === "started"
        ? "بدأنا! الألعاب توصل قريب 🎲"
        : players.length === 0
          ? "امسحوا الباركود وتعالوا! 📱"
          : players.length === 1
            ? `هلا ${players[0].name}! ننتظر الباقين`
            : `${players.length} لاعبين! جاهزين؟ 🔥`;

  return (
    <div className="flex min-h-screen flex-col">
      <div className="shemagh h-3.5" />
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-6 px-6 py-6 md:px-11">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="font-display text-[40px] leading-none text-shemagh">
            قعدة
          </Link>
          <span className="font-display text-[34px] leading-none">🎮 غرفة جديدة</span>
          <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
            {conn === "connecting" ? "⏳ نجهّز الغرفة…" : conn === "error" ? "⚠️ ما اتصلنا" : `👥 ${players.length} دخلوا`}
          </span>
        </header>

        <div className="flex flex-1 flex-wrap gap-8">
          {/* الباركود والكود */}
          <section className="flex flex-[0_0_340px] -rotate-[1.5deg] flex-col items-center justify-center gap-3.5 rounded-[32px] bg-white p-6">
            <span className="font-display text-[28px]">📱 امسحوا وادخلوا</span>
            <div className="flex h-[200px] w-[200px] items-center justify-center">
              {joinUrl ? (
                <QRCodeSVG value={joinUrl} size={200} fgColor="#3B2418" bgColor="#FFFFFF" level="M" />
              ) : (
                <span className="text-sm">…</span>
              )}
            </div>
            <span>أو ادخلوا الموقع واكتبوا الكود</span>
            <span dir="ltr" className="font-display text-[68px] leading-none tracking-[8px] text-shemagh">
              {code ?? "····"}
            </span>
          </section>

          {/* الفرق */}
          <section className="grid min-w-[300px] flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
            {teams.map((t) => (
              <div
                key={t.id}
                className={`flex flex-col gap-3 rounded-[28px] p-5 ${t.id === "a" ? "bg-saffron" : "bg-mint"}`}
              >
                <label className="flex items-center gap-2 font-display text-[34px]">
                  <span>{t.emoji}</span>
                  <input
                    aria-label={`اسم الفريق ${t.name}`}
                    value={t.name}
                    onChange={(e) => renameTeam(t.id, e.target.value)}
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

          {/* دلّول */}
          <section className="hidden flex-[0_0_220px] flex-col items-center justify-end gap-1.5 xl:flex">
            <span className="rotate-3 rounded-[22px_22px_6px_22px] bg-white px-4 py-3 text-[17px] font-medium leading-normal">
              {bubble}
            </span>
            <Dallool mood={status === "started" ? "wow" : players.length ? "happy" : "think"} className="h-[224px] w-[190px]" />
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
            {showPin && <span>اللي يدخل بهالرمز يصير المقدّم.</span>}
            <button type="button" onClick={newRoom} className="underline">
              غرفة جديدة
            </button>
          </div>
          <button
            type="button"
            disabled={!canStart || status === "started"}
            onClick={() => setStatus("started")}
            className="rounded-[18px] bg-shemagh px-10 py-3.5 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
          >
            {status === "started" ? "بدأنا! 🎉" : canStart ? "يلا نبدأ 🎲" : "ننتظر لاعبين…"}
          </button>
        </footer>
      </div>
    </div>
  );
}
