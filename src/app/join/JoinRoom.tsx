"use client";

import { UnoPlayer } from "./UnoViews";
import { BalootPlayer } from "./BalootViews";
import { ask } from "@/components/Dialogs";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { useSearchParams } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import Dallool from "@/components/Dallool";
import { useApplyDarkMode } from "@/lib/night-mode";
import {
  BoardPlayer,
  CodenamesPlayer,
  HivePlayer,
  MafiaPlayer,
  FastestPlayer,
  OutsiderPlayer,
  PickingView,
  type PresenterInfo,
  ResultsPlayer,
  NightPlayer,
  TabooPlayer,
  Top10Player,
  PresenterWatch,
} from "./PlayerViews";
import { ColorPlayer, DrawPlayer, ProverbPlayer, WhoisPlayer } from "./PartyViews";
import { GeoPlayer } from "./GeoViews";
import { GuessPlayer } from "./GuessViews";
import { EmojiPlayer, FunnyPlayer, LettersPlayer, LiesPlayer, PasswordPlayer, TrapPlayer, WavePlayer } from "./NewViews";
import { useTurnBuzz } from "@/lib/buzz";
import {
  AVATARS,
  DEFAULT_TEAMS,
  GAME_TITLES,
  PRESENTER_GAMES,
  TEAM_GAMES,
  type Meta,
  type PlayerAction,
  type PlayerPresence,
  type PrivateData,
  type RoomState,
  channelName,
  deviceId,
  testerId,
  testerKey,
  flattenPresence,
  normalizeDigits,
  supabase,
} from "@/lib/room";

type Phase =
  "form" | "connecting" | "waiting" | "notfound" | "error" | "closed";

const PROFILE_KEY = "qadaa-profile";
/** الجلسة: لو تحدّث الجوال أو قفل الشاشة، يرجع لنفس الغرفة بنفس الهوية */
const SESSION_KEY = "qadaa-session";
const SESSION_TTL = 6 * 60 * 60 * 1000;

type Session = {
  code: string;
  name: string;
  emoji: string;
  pin?: string;
  at: number;
};

function savedProfile(): { name?: string; emoji?: string } {
  try {
    return JSON.parse(localStorage.getItem(testerKey(PROFILE_KEY)) ?? "{}");
  } catch {
    return {};
  }
}

/** جلسة محفوظة لنفس الغرفة (أو بدون كود بالرابط) وعمرها أقل من ٦ ساعات */
function savedSession(codeParam: string): Session | null {
  try {
    const s = JSON.parse(
      localStorage.getItem(testerKey(SESSION_KEY)) ?? "null",
    ) as Session | null;
    if (!s || Date.now() - s.at > SESSION_TTL) return null;
    if (codeParam && codeParam !== s.code) return null;
    return s;
  } catch {
    return null;
  }
}

const saveSession = (s: Omit<Session, "at">) =>
  localStorage.setItem(
    testerKey(SESSION_KEY),
    JSON.stringify({ ...s, at: Date.now() }),
  );
const clearSession = () => localStorage.removeItem(testerKey(SESSION_KEY));

/** لاعب افتراضي من لوحة التجربة: يدخل الغرفة لحاله بالاسم والوجه اللي بالرابط */
function testerSession(params: URLSearchParams): Session | null {
  const name = params.get("name")?.trim();
  const code = normalizeDigits(params.get("code") ?? "");
  if (!testerId() || !name || code.length !== 4) return null;
  const pin = normalizeDigits(params.get("pin") ?? "");
  return {
    code,
    name: name.slice(0, 16),
    emoji: params.get("emoji") || AVATARS[0],
    ...(pin ? { pin } : {}),
    at: Date.now(),
  };
}

/** شبكة الوجوه: نفسها في صفحة الدخول وتعديل الاسم */
function AvatarGrid({ value, onPick }: { value: string; onPick: (a: string) => void }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {AVATARS.map((a) => (
        <button
          key={a}
          type="button"
          aria-pressed={value === a}
          onClick={() => onPick(a)}
          className={`h-14 rounded-2xl text-3xl ${value === a ? "bg-saffron ring-[3px] ring-coffee" : "bg-white"}`}
        >
          {a}
        </button>
      ))}
    </div>
  );
}

/** تعديل الاسم والوجه وهو بغرفة الانتظار */
function EditProfile({
  name,
  emoji,
  onSave,
  onCancel,
}: {
  name: string;
  emoji: string;
  onSave: (name: string, emoji: string) => void;
  onCancel: () => void;
}) {
  const [n, setN] = useState(name);
  const [e, setE] = useState(emoji);
  return (
    <form
      className="pop-in flex flex-col gap-4 rounded-[24px] bg-white/70 p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (n.trim()) onSave(n, e);
      }}
    >
      <label className="flex flex-col gap-2">
        <span className="font-medium">اسمك</span>
        <input
          value={n}
          maxLength={16}
          autoFocus
          onChange={(ev) => setN(ev.target.value)}
          className="h-14 rounded-2xl bg-white px-4 text-xl outline-none focus:ring-[3px] focus:ring-coffee"
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">وجهك</legend>
        <AvatarGrid value={e} onPick={setE} />
      </fieldset>
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!n.trim()}
          className="h-14 flex-1 rounded-[18px] bg-cardamom font-display text-2xl text-white disabled:opacity-50"
        >
          احفظ ✅
        </button>
        <button type="button" onClick={onCancel} className="h-14 rounded-[18px] bg-white px-5 text-lg">
          إلغاء
        </button>
      </div>
    </form>
  );
}

export default function JoinRoom() {
  useApplyDarkMode();
  use(browser("الاسم والصورة ينحفظون في المتصفح."));
  const params = useSearchParams();
  const [profile] = useState(savedProfile);
  const [resume] = useState(
    () =>
      testerSession(new URLSearchParams(params.toString())) ??
      savedSession(normalizeDigits(params.get("code") ?? "")),
  );
  const [code, setCode] = useState(
    () => resume?.code ?? normalizeDigits(params.get("code") ?? ""),
  );
  const [name, setName] = useState(resume?.name ?? profile.name ?? "");
  const [emoji, setEmoji] = useState(
    resume?.emoji ?? profile.emoji ?? AVATARS[0],
  );
  const [myId, setMyId] = useState<string | null>(() =>
    resume ? deviceId() : null,
  );
  const [isPresenter, setIsPresenter] = useState(false);
  const [pin, setPin] = useState("");
  const [editing, setEditing] = useState(false);
  const [phase, setPhase] = useState<Phase>(resume ? "connecting" : "form");
  const [online, setOnline] = useState(true);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [presenter, setPresenter] = useState<PresenterInfo | null>(null);
  const [secret, setSecret] = useState<PrivateData>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const meRef = useRef<PlayerPresence | null>(null);
  const codeRef = useRef("");

  /** يفتح القناة. ما يغيّر الحالة إلا من داخل ردود القناة */
  const openChannel = useCallback(
    (me: PlayerPresence, cleanCode: string, resuming: boolean) => {
      channelRef.current?.unsubscribe();
      const ch = supabase().channel(channelName(cleanCode), {
        config: { presence: { key: me.id }, broadcast: { self: false } },
      });
      channelRef.current = ch;
      codeRef.current = cleanCode;
      let foundHost = false;
      let joined = false;

      ch.on("presence", { event: "sync" }, () => {
        const all = flattenPresence(
          ch.presenceState<Meta>() as unknown as Record<string, Meta[]>,
        );
        if (all.some((m) => m.role === "host")) {
          foundHost = true;
          setPhase((p) =>
            p === "connecting" || p === "notfound" ? "waiting" : p,
          );
        }
      })
        .on("broadcast", { event: "private" }, ({ payload }) => {
          const p = payload as { to: string; data: PrivateData };
          if (p.to === me.id) setSecret(p.data);
        })
        .on("broadcast", { event: "presenter" }, ({ payload }) => {
          const p = payload as { to: string | null } & PresenterInfo;
          if (p.to === me.id)
            setPresenter({ question: p.question, answer: p.answer });
        })
        .on("broadcast", { event: "closed" }, () => {
          // الشاشة طلعت وأنهت اللعبة
          clearSession();
          ch.unsubscribe();
          if (channelRef.current === ch) channelRef.current = null;
          codeRef.current = "";
          setRoom(null);
          setPhase("closed");
        })
        .on("broadcast", { event: "room" }, ({ payload }) => {
          foundHost = true;
          setRoom(payload as RoomState);
          setPhase("waiting");
        })
        .subscribe(async (s) => {
          if (channelRef.current !== ch) return;
          if (s === "SUBSCRIBED") {
            joined = true;
            setOnline(true);
            await ch.track(me);
            // «هلا»: الشاشة ترد بحالة الغرفة وبطاقتنا السرية لو عندنا وحدة
            ch.send({
              type: "broadcast",
              event: "hello",
              payload: { id: me.id },
            });
            setTimeout(
              () => {
                if (!foundHost && channelRef.current === ch) {
                  setPhase("notfound");
                  if (resuming) clearSession();
                }
              },
              resuming ? 7000 : 5000,
            );
          } else if (
            s === "CHANNEL_ERROR" ||
            s === "TIMED_OUT" ||
            s === "CLOSED"
          ) {
            if (joined) setOnline(false);
            else if (s !== "CLOSED") setPhase("error");
          }
        });
    },
    [],
  );

  // رجوع تلقائي للغرفة لو فيه جلسة محفوظة
  useEffect(() => {
    if (resume) {
      const me: PlayerPresence = {
        role: "player",
        id: deviceId(),
        name: resume.name,
        emoji: resume.emoji,
        ...(resume.pin ? { pin: resume.pin } : {}),
      };
      meRef.current = me;
      openChannel(me, resume.code, true);
    }
    return () => void channelRef.current?.unsubscribe();
  }, [resume, openChannel]);

  // لما يرجع الجوال من القفل أو يرجع النت: نتأكد إن القناة شغالة، وإلا نفتحها من جديد
  useEffect(() => {
    const revive = () => {
      if (
        document.visibilityState !== "visible" ||
        !meRef.current ||
        !codeRef.current
      )
        return;
      const ch = channelRef.current;
      if (!ch || ch.state !== "joined") {
        openChannel(meRef.current, codeRef.current, true);
      } else {
        void ch.track(meRef.current);
        ch.send({
          type: "broadcast",
          event: "hello",
          payload: { id: meRef.current.id },
        });
      }
      const s = savedSession(codeRef.current);
      if (s) saveSession(s);
    };
    document.addEventListener("visibilitychange", revive);
    window.addEventListener("online", revive);
    window.addEventListener("focus", revive);
    return () => {
      document.removeEventListener("visibilitychange", revive);
      window.removeEventListener("online", revive);
      window.removeEventListener("focus", revive);
    };
  }, [openChannel]);

  const connect = () => {
    const cleanCode = normalizeDigits(code);
    if (cleanCode.length !== 4 || !name.trim()) return;
    localStorage.setItem(
      testerKey(PROFILE_KEY),
      JSON.stringify({ name: name.trim(), emoji }),
    );

    const me: PlayerPresence = {
      role: "player",
      id: deviceId(),
      name: name.trim().slice(0, 16),
      emoji,
      ...(isPresenter && pin ? { pin: normalizeDigits(pin) } : {}),
    };
    saveSession({
      code: cleanCode,
      name: me.name,
      emoji,
      ...(me.pin ? { pin: me.pin } : {}),
    });
    meRef.current = me;
    setMyId(me.id);
    setPhase("connecting");
    openChannel(me, cleanCode, false);
  };

  /** يغيّر الاسم والوجه، والشاشة تشوف التغيير على طول (بس بغرفة الانتظار) */
  const updateProfile = (newName: string, newEmoji: string) => {
    const me = meRef.current;
    if (!me) return;
    const next: PlayerPresence = { ...me, name: newName.trim().slice(0, 16), emoji: newEmoji };
    meRef.current = next;
    setName(next.name);
    setEmoji(newEmoji);
    localStorage.setItem(testerKey(PROFILE_KEY), JSON.stringify({ name: next.name, emoji: newEmoji }));
    const sess = savedSession(codeRef.current);
    if (sess) saveSession({ ...sess, name: next.name, emoji: newEmoji });
    void channelRef.current?.track(next);
  };

  const leave = () => {
    clearSession();
    channelRef.current?.unsubscribe();
    channelRef.current = null;
    codeRef.current = "";
    meRef.current = null;
    setRoom(null);
    setPhase("form");
  };

  const send = (a: PlayerAction) =>
    channelRef.current?.send({
      type: "broadcast",
      event: "action",
      payload: a,
    });

  const teams = room?.teams ?? DEFAULT_TEAMS;
  const team = myId ? room?.assign?.[myId] : undefined;
  const myTeam = teams.find((t) => t.id === team);
  const amPresenter = room?.presenterId && room.presenterId === myId;
  /** الألعاب اللي فيها دور للمقدّم، وفي الباقي يتابع بس */
  const watching =
    !!amPresenter &&
    room?.status === "playing" &&
    !!room.game &&
    !PRESENTER_GAMES.includes(room.game.kind);
  // يهتز الجوال لما يجي دورك (المقدّم يتابع بس)
  useTurnBuzz(watching ? null : room?.game, myId);
  const teamGame =
    !!room?.gameKind &&
    TEAM_GAMES[room.gameKind] !== undefined &&
    room.status !== "picking" &&
    // توب ١٠ وخمّنها «كل واحد لحاله» ما فيها فرق، ولا نتيجة لعبة فردية
    !((room.game?.kind === "top10" || room.game?.kind === "guess") && !room.game.teams) &&
    !(room.status === "results" && room.results?.solo);

  if (phase === "form") {
    const ready = normalizeDigits(code).length === 4 && name.trim().length > 0;
    return (
      <Shell>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            connect();
          }}
        >
          <div className="flex items-center gap-3">
            <Dallool mood="happy" className="h-[90px] w-[76px] flex-none" />
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-4xl">ادخل القعدة 📱</h1>
              <span className="text-[15px] text-coffee/80">الكود مكتوب على التلفزيون تحت الباركود</span>
            </div>
          </div>

          <label className="flex flex-col gap-2">
            <span className="font-medium">كود الغرفة (على التلفزيون)</span>
            <input
              dir="ltr"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(normalizeDigits(e.target.value))}
              placeholder="0000"
              className="h-16 rounded-2xl bg-white text-center font-display text-4xl tracking-[10px] text-shemagh outline-none focus:ring-[3px] focus:ring-coffee"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-medium">اسمك</span>
            <input
              value={name}
              maxLength={16}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً: هيثم"
              className="h-14 rounded-2xl bg-white px-4 text-xl outline-none focus:ring-[3px] focus:ring-coffee"
            />
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-medium">اختر وجهك</legend>
            <AvatarGrid value={emoji} onPick={setEmoji} />
          </fieldset>

          {isPresenter && (
            <input
              dir="ltr"
              inputMode="numeric"
              maxLength={4}
              aria-label="رمز المقدّم"
              value={pin}
              onChange={(e) => setPin(normalizeDigits(e.target.value))}
              placeholder="رمز المقدّم"
              className="h-14 rounded-2xl bg-white text-center text-2xl tracking-[6px] outline-none focus:ring-[3px] focus:ring-coffee"
            />
          )}

          <button
            type="submit"
            disabled={!ready}
            className="mt-2 h-16 rounded-[18px] bg-shemagh font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
          >
            يلا ندخل 🎲
          </button>
          {/* المقدّم: رابط صغير بدل مربع اختيار يلخبط اللاعب العادي */}
          <button
            type="button"
            onClick={() => setIsPresenter((v) => !v)}
            className="self-center text-[15px] text-coffee/80 underline"
          >
            {isPresenter ? "لا، أنا لاعب عادي" : "🎤 أنا المقدّم (عندي رمز من الشاشة)"}
          </button>
        </form>
      </Shell>
    );
  }

  if (phase === "connecting") {
    return (
      <Shell center>
        <Dallool mood="think" className="h-[200px] w-[170px]" />
        <p className="font-display text-3xl">
          {resume ? `نرجّعك لغرفة ${code}…` : "ندوّر على الغرفة…"}
        </p>
        {resume && (
          <button type="button" onClick={leave} className="text-sm">
            أبي أدخل غرفة ثانية
          </button>
        )}
      </Shell>
    );
  }

  if (phase === "closed") {
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Dallool mood="sad" className="h-[200px] w-[170px]" />
          <p className="font-display text-4xl">انتهت اللعبة 👋</p>
          <p className="text-lg leading-relaxed">
            الشاشة طلعت وسكّرت الغرفة. لو بتلعبون مرة ثانية، ادخلوا بالكود الجديد
            اللي يطلع على التلفزيون.
          </p>
          <button
            type="button"
            onClick={leave}
            className="h-14 rounded-2xl bg-shemagh px-8 font-display text-2xl text-white"
          >
            أدخل غرفة جديدة
          </button>
        </div>
      </Shell>
    );
  }

  if (phase === "notfound" || phase === "error") {
    return (
      <Shell center>
        <Dallool mood="sad" className="h-[200px] w-[170px]" />
        <p className="font-display text-3xl">
          {phase === "notfound"
            ? `ما لقينا غرفة ${normalizeDigits(code)} 😕`
            : "النت فيه شي 😅"}
        </p>
        <p>
          {phase === "notfound"
            ? "تأكد من الكود على التلفزيون، وإن الشاشة مفتوحة."
            : "تأكد من النت وجرّب مرة ثانية."}
        </p>
        <button
          type="button"
          onClick={leave}
          className="h-14 rounded-2xl bg-white px-6 font-bold"
        >
          رجوع
        </button>
      </Shell>
    );
  }

  // داخل الغرفة
  const inLobby = !room || room.status === "lobby";
  // أول ما يختارون اللعبة يقفل التعديل
  if (!inLobby && editing) setEditing(false);
  const g = room?.game;
  return (
    <Shell>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="text-4xl leading-none">{emoji}</span>
          <div className="flex flex-col">
            <span className="text-lg font-bold">{name}</span>
            {amPresenter && !inLobby ? (
              <span className="text-sm">🎤 المقدّم</span>
            ) : (
              teamGame &&
              myTeam && (
                <span className="text-sm">
                  {myTeam.emoji} {myTeam.name}
                </span>
              )
            )}
          </div>
        </div>
        <span className="flex items-center gap-1.5">
          <span
            dir="ltr"
            className="rounded-full bg-white px-3 py-1.5 text-sm font-medium"
          >
            غرفة {normalizeDigits(code)}
          </span>
          <button
            type="button"
            onClick={async () => {
              const ok = await ask({
                title: "تطلع من الغرفة؟",
                body: "بتطلع من اللعبة، وتقدر ترجع بكود الغرفة لو بغيت.",
                yes: "أطلع",
                no: "أكمّل اللعب 🎲",
                mood: "sad",
                danger: true,
              });
              if (ok) leave();
            }}
            className="rounded-full bg-white/60 px-2.5 py-1.5 text-sm"
            aria-label="اطلع من الغرفة"
          >
            🚪
          </button>
        </span>
      </div>

      {room?.paused && (
        <div className="pop-in fixed inset-0 z-40 grid place-items-center bg-coffee/75 p-6 text-center backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2 rounded-[28px] bg-paper px-8 py-7">
            <span className="font-display text-4xl">⏸️ اللعبة واقفة</span>
            <span className="text-lg">ننتظر الشاشة تكمّل</span>
          </div>
        </div>
      )}

      {!online && (
        <div className="pop-in sticky top-2 z-30 rounded-[18px] bg-coffee px-4 py-2.5 text-center text-paper">
          📴 النت قطع… نرجّعك للعبة تلقائياً
        </div>
      )}

      {inLobby && (
        <>
          {amPresenter && (
            <div className="-rotate-1 rounded-[22px] bg-shemagh px-4 py-3 text-center font-medium text-white">
              🎤 أنت المقدّم! بتشوف الأجوبة هنا لما تبدأ اللعبة.
            </div>
          )}
          {editing ? (
            <EditProfile
              name={name}
              emoji={emoji}
              onSave={(n, e) => {
                updateProfile(n, e);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <Dallool mood="happy" className="h-[230px] w-[195px]" />
              <p className="font-display text-4xl">أنت داخل! ✅</p>
              <p className="text-lg">عيونك على التلفزيون، وننتظر الشاشة تبدأ.</p>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="mt-2 rounded-full bg-white px-5 py-2.5 font-medium"
              >
                ✏️ عدّل اسمك ووجهك
              </button>
            </div>
          )}
        </>
      )}

      <div
        key={`${room?.status}-${g?.kind ?? ""}`}
        className="anim-in flex flex-1 flex-col gap-5"
      >
        {room?.status === "picking" && <PickingView />}
        {room?.status === "teams" && (
          <>
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <Dallool mood="happy" className="h-[200px] w-[170px]" />
              <p className="text-lg">بنلعب</p>
              <p className="font-display text-4xl">
                {room.gameKind ? GAME_TITLES[room.gameKind] : ""}
              </p>
              <p className="text-lg">الفرق تتوزّع من الشاشة 👀</p>
            </div>
            {amPresenter ? (
              <div className="pop-in rounded-[22px] bg-shemagh px-4 py-5 text-center font-display text-3xl text-white">
                🎤 أنت المقدّم، مو مع أي فريق
              </div>
            ) : (
              myTeam && (
                <div
                  key={team}
                  className={`pop-in rounded-[22px] px-4 py-5 text-center font-display text-3xl ${team === "a" ? "bg-saffron" : "bg-mint"}`}
                >
                  فريقك: {myTeam.emoji} {myTeam.name}
                </div>
              )
            )}
          </>
        )}
        {room?.status === "playing" && !g && <PickingView starting />}
        {watching && <PresenterWatch />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "fastest" &&
          myId && (
            <FastestPlayer
              key={g.questionId}
              game={g}
              myId={myId}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "board" &&
          myId && (
            <BoardPlayer
              game={g}
              room={room}
              myTeam={myTeam?.id ?? null}
              isPresenter={!!amPresenter}
              presenter={presenter}
              myId={myId}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "outsider" &&
          myId && (
            <OutsiderPlayer
              key={g.round}
              game={g}
              room={room}
              card={
                secret?.kind === "outsider-card" && secret.round === g.round
                  ? secret
                  : null
              }
              myId={myId}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "taboo" &&
          myId && (
            <TabooPlayer
              game={g}
              room={room}
              card={secret?.kind === "taboo-card" ? secret : null}
              myId={myId}
              myTeam={team ?? "a"}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "top10" &&
          myId && (
            <Top10Player
              key={`${g.listId}-${g.seq}`}
              game={g}
              myId={myId}
              myTeam={team ?? "a"}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "codenames" &&
          myId && (
            <CodenamesPlayer
              key={g.gameId}
              game={g}
              room={room}
              keyColors={
                secret?.kind === "codenames-key" && secret.gameId === g.gameId
                  ? secret.colors
                  : null
              }
              myId={myId}
              myTeam={team ?? "a"}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "hive" &&
          myId && (
            <HivePlayer
              game={g}
              room={room}
              myId={myId}
              myTeam={team ?? "a"}
              isPresenter={!!amPresenter}
              presenter={presenter}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "mafia" &&
          myId && (
            <MafiaPlayer
              key={g.gameId}
              game={g}
              card={
                secret?.kind === "mafia-role" && secret.gameId === g.gameId
                  ? secret
                  : null
              }
              myId={myId}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "draw" &&
          myId && (
            <DrawPlayer
              game={g}
              card={secret?.kind === "draw-word" ? secret : null}
              myId={myId}
              code={normalizeDigits(code)}
              send={send}
            />
          )}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "whois" &&
          myId && <WhoisPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "color" &&
          myId && <ColorPlayer game={g} myId={myId} send={send} secret={secret} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "geo" &&
          myId && <GeoPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "guess" &&
          myId && <GuessPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "emoji" &&
          myId && <EmojiPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "letters" &&
          myId && <LettersPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "lies" &&
          myId && <LiesPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "trap" &&
          myId && <TrapPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "password" &&
          myId && <PasswordPlayer game={g} secret={secret} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "funny" &&
          myId && <FunnyPlayer game={g} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "wave" &&
          myId && <WavePlayer game={g} secret={secret} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "baloot" &&
          myId && <BalootPlayer game={g} secret={secret} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "uno" &&
          myId && <UnoPlayer game={g} secret={secret} myId={myId} send={send} />}
        {!watching &&
          room?.status === "playing" &&
          g?.kind === "proverb" &&
          myId && (
            <ProverbPlayer
              game={g}
              myId={myId}
              isPresenter={!!amPresenter}
              presenter={presenter}
              send={send}
            />
          )}
        {room?.status === "night" && room.night && <NightPlayer night={room.night} myId={myId} />}
        {room?.status === "results" && room.results && (
          <ResultsPlayer
            room={room}
            myTeam={amPresenter ? null : (team ?? "a")}
            myId={myId}
          />
        )}
      </div>
    </Shell>
  );
}

function Shell({
  children,
  center = false,
}: {
  children: React.ReactNode;
  center?: boolean;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <div className="shemagh h-3" />
      <main
        className={`mx-auto flex w-full max-w-[440px] flex-1 flex-col gap-5 px-5 py-6 ${center ? "items-center justify-center text-center" : ""}`}
      >
        {children}
      </main>
    </div>
  );
}
