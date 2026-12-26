"use client";

import UnoHost from "./UnoHost";
import BalootHost from "./BalootHost";
import { loadWordBank } from "@/lib/wordbank";
import { opt } from "@/lib/options";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";
import { track } from "@vercel/analytics";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  DEFAULT_TEAMS,
  GAME_TITLES,
  TEAM_GAMES,
  type GameState,
  type Meta,
  type PlayerAction,
  type PlayerMeta,
  type PlayerPresence,
  type PrivateData,
  type Results,
  type RoomState,
  type Team,
  type TeamId,
  channelName,
  deviceId,
  flattenPresence,
  randomDigits,
  supabase,
} from "@/lib/room";
import LobbyView from "./LobbyView";
import Dallool from "@/components/Dallool";
import { sfx } from "@/lib/sound";
import { useApplyDarkMode } from "@/lib/night-mode";
import { games as GAME_LIST } from "@/lib/games";
import GamePicker, { type GameChoice } from "./GamePicker";
import FastestHost from "./FastestHost";
import BoardHost from "./BoardHost";
import ResultsHost from "./ResultsHost";
import OutsiderHost from "./OutsiderHost";
import TabooHost from "./TabooHost";
import Top10Host from "./Top10Host";
import CodenamesHost from "./CodenamesHost";
import HiveHost from "./HiveHost";
import MafiaHost from "./MafiaHost";
import DrawHost from "./DrawHost";
import WhoisHost from "./WhoisHost";
import ColorHost from "./ColorHost";
import GeoHost from "./GeoHost";
import GuessHost from "./GuessHost";
import ProverbHost from "./ProverbHost";
import EmojiHost from "./EmojiHost";
import LettersHost from "./LettersHost";
import LiesHost from "./LiesHost";
import TrapHost from "./TrapHost";
import PasswordHost from "./PasswordHost";
import WaveHost from "./WaveHost";
import FunnyHost from "./FunnyHost";
import TeamSetup from "./TeamSetup";
import { LeaveGuard, PauseCtl } from "./HostShell";
import { isPaused, setPaused, usePaused } from "@/lib/clock";
import TestLab from "./TestLab";
import { useAccount } from "@/components/SignInGate";
import { Paywall } from "@/components/Plans";
import { authedPost, firebaseReady } from "@/lib/firebase";
import { SessionLog } from "@/lib/session-log";
import { type Night, addResults, emptyNight, summarize } from "@/lib/night";
import NightHost from "./NightHost";

export type Conn = "connecting" | "live" | "error";

/** رمز الغرفة ورمز المقدّم: ينحفظون للتبويب عشان التحديث ما يغيّرهم */
/** يحتاج توزيع فرق قبل ما يبدأ؟ (خمّنها: حسب اختيار المضيف) */
function needsTeams(c: GameChoice) {
  if (c.kind === "guess") return c.options?.teams === 1;
  if (c.kind === "top10") return opt("top10", c.options, "teams") === 1;
  return TEAM_GAMES[c.kind] !== undefined;
}

function loadOrCreateRoom() {
  const saved = sessionStorage.getItem("qadaa-host");
  if (saved) return JSON.parse(saved) as { code: string; pin: string };
  const fresh = { code: randomDigits(4), pin: randomDigits(4) };
  sessionStorage.setItem("qadaa-host", JSON.stringify(fresh));
  return fresh;
}

/** توزيع الفرق وأسماؤها: ينحفظون للتبويب عشان تحديث الشاشة ما يلخبطهم */
const TEAMS_KEY = "qadaa-host-teams";
const NO_PLAYERS: PlayerMeta[] = [];
function loadTeams(): { teams: Team[]; assign: Record<string, TeamId> } {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TEAMS_KEY) ?? "null");
    if (saved?.teams?.length === 2 && saved.assign) return saved;
  } catch {}
  return { teams: DEFAULT_TEAMS, assign: {} };
}

/** السهرة: ترتيب كل ألعاب القعدة، ينحفظ للتبويب لين تسكّر الغرفة */
/** الغرفة تتسكّر بعد نص ساعة بدون نشاط، والتنبيه قبلها بدقيقتين */
const IDLE_CLOSE = 30 * 60_000;
const IDLE_WARN = 2 * 60_000;
const NIGHT_KEY = "qadaa-night";
function loadNight(): Night {
  try {
    const saved = JSON.parse(sessionStorage.getItem(NIGHT_KEY) ?? "null");
    if (saved?.players && Array.isArray(saved.games)) return saved;
  } catch {}
  return emptyNight();
}

/** اللي تحتاجه كل لعبة من الشاشة */
export type HostContext = {
  players: PlayerMeta[];
  teams: Team[];
  presenterId: string | null;
  publish: (game: GameState) => void;
  onAction: (handler: ((a: PlayerAction) => void) | null) => void;
  sendPresenter: (payload: { question: string; answer: string } | null) => void;
  sendPrivate: (to: string, data: PrivateData) => void;
  finish: (results: Results) => void;
  quit: () => void;
  /** وضع «الشاشة بس»: محد دخل بجواله، والفريقين يلعبون من الشاشة */
  screenOnly: boolean;
};

export default function HostApp() {
  use(browser("رمز الغرفة ينولد وينحفظ في المتصفح."));
  const [{ code, pin }] = useState(loadOrCreateRoom);
  useApplyDarkMode();
  // وضع التجربة: /host?lab=1 للإدارة بس، مع لاعبين افتراضيين
  const { admin } = useAccount();
  const [labAsked] = useState(
    () => new URLSearchParams(window.location.search).get("lab") === "1",
  );
  const lab = labAsked && admin;
  // لعبة خلصت مرتها المجانية وما فيه تذكرة: نعرض الباقات بدل ما نبدأ
  const [paywall, setPaywall] = useState<string | null>(null);
  const mayPlay = async (kind: string) => {
    // كلمات «برا السالفة» و«ولا كلمة» من قاعدة البيانات (ما توقف اللعبة لو تأخرت)
    if (kind === "outsider" || kind === "taboo" || kind === "password") await loadWordBank();
    if (lab || !firebaseReady) return true;
    try {
      const r = await authedPost<{ ok: boolean }>("/api/pay", { action: "can", kind });
      if (r.ok) return true;
      setPaywall(GAME_TITLES[kind as keyof typeof GAME_TITLES] ?? "اللعبة");
      return false;
    } catch {
      return true; // لو السيرفر ما رد ما نوقف القعدة
    }
  };
  const [origin] = useState(() => window.location.origin);
  const [conn, setConn] = useState<Conn>("connecting");
  const [present, setPresent] = useState<PlayerPresence[]>([]);
  const joinOrderRef = useRef(new Map<string, number>());
  // إقفال الغرفة تلقائياً لو ما فيه نشاط (IDLE_CLOSE): آخر نشاط، وحالة التنبيه
  const activityRef = useRef(0); // يتعبّى أول ما تفتح الصفحة (تأثير status تحت)
  const [idle, setIdle] = useState<{ warn: boolean; left: number } | null>(null);
  const [expired, setExpired] = useState(false);
  const presentIdsRef = useRef("");
  const [saved] = useState(loadTeams);
  const [teams, setTeams] = useState<Team[]>(saved.teams);
  const [assign, setAssign] = useState<Record<string, TeamId>>(saved.assign);
  useEffect(() => {
    sessionStorage.setItem(TEAMS_KEY, JSON.stringify({ teams, assign }));
  }, [teams, assign]);
  const [status, setStatus] = useState<RoomState["status"]>("lobby");
  // عدّ ٣-٢-١ قبل ما تبدأ اللعبة (اللعبة ما تنفتح إلا بعده، عشان مؤقتها ما يمشي)
  const [intro, setIntro] = useState(0);
  const play = () => {
    setIntro(3);
    setStatus("playing");
  };
  const [choice, setChoice] = useState<GameChoice | null>(null);
  const [screenOnly, setScreenOnly] = useState(false);
  const [game, setGame] = useState<GameState | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [night, setNight] = useState<Night>(loadNight);
  useEffect(() => {
    sessionStorage.setItem(NIGHT_KEY, JSON.stringify(night));
  }, [night]);
  const nightSummary = useMemo(() => summarize(night), [night]);
  const [roster, setRoster] = useState<PlayerMeta[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const actionRef = useRef<((a: PlayerAction) => void) | null>(null);
  const presenterMsgRef = useRef<{ question: string; answer: string } | null>(
    null,
  );
  const privateRef = useRef(new Map<string, PrivateData>());
  const leavingRef = useRef(false);
  // سجل اللعبة للوحة الإدارة: إجابات اللاعبين وتغيّر الجولات
  const [log] = useState(() => new SessionLog());

  /** اللاعبين مع فرقهم حسب توزيع الشاشة */
  const players: PlayerMeta[] = useMemo(
    () => present.map((p) => ({ ...p, team: assign[p.id] ?? "a" })),
    [present, assign],
  );

  const presenterId = useMemo(
    () => players.find((p) => p.pin === pin)?.id ?? null,
    [players, pin],
  );
  /** اللي يلعبون: الكل إلا المقدّم، هو لحاله وما يدخل فريق ولا ينحسب */
  const gamers: PlayerMeta[] = useMemo(
    () => players.filter((p) => p.id !== presenterId),
    [players, presenterId],
  );
  const presenter = players.find((p) => p.id === presenterId) ?? null;

  const paused = usePaused();
  const roomState: RoomState = useMemo(
    () => ({
      status,
      paused: status === "playing" && paused,
      gameKind: choice?.kind ?? null,
      teams,
      assign,
      presenterId,
      game,
      results,
      night: nightSummary.games ? nightSummary : null,
    }),
    [status, paused, choice, teams, assign, presenterId, game, results, nightSummary],
  );
  const roomStateRef = useRef(roomState);
  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  const broadcast = useCallback((state: RoomState) => {
    channelRef.current?.send({
      type: "broadcast",
      event: "room",
      payload: state,
    });
  }, []);

  const sendPresenterNow = useCallback(() => {
    const id = roomStateRef.current.presenterId;
    channelRef.current?.send({
      type: "broadcast",
      event: "presenter",
      payload: {
        to: id,
        ...(presenterMsgRef.current ?? { question: null, answer: null }),
      },
    });
  }, []);

  useEffect(() => {
    const ch = supabase().channel(channelName(code), {
      config: { presence: { key: "host" }, broadcast: { self: false } },
    });
    channelRef.current = ch;

    ch.on("presence", { event: "sync" }, () => {
      const all = flattenPresence(
        ch.presenceState<Meta>() as unknown as Record<string, Meta[]>,
      );
      // ترتيب الدخول: أول من دخل أول (الاتصال ما يضمن الترتيب)
      const order = joinOrderRef.current;
      const list = all
        .filter((m): m is PlayerPresence => m.role === "player")
        .map((m) => {
          if (!order.has(m.id)) order.set(m.id, order.size);
          return m;
        })
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
      // نشاط بس لو أحد دخل أو طلع فعلاً (مو كل تحديث للاتصال)
      const ids = list.map((m) => m.id).sort().join(",");
      if (ids !== presentIdsRef.current) {
        presentIdsRef.current = ids;
        activityRef.current = Date.now();
      }
      setPresent(list);
      // اللي يدخل جديد يروح للفريق الأقل، والمضيف يقدر يسحبه بعدين
      setAssign((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const pl of list) {
          if (next[pl.id]) continue;
          const here = list.filter((x) => next[x.id]);
          const a = here.filter((x) => next[x.id] === "a").length;
          const b = here.length - a;
          next[pl.id] = a <= b ? "a" : "b";
          changed = true;
        }
        return changed ? next : prev;
      });
    })
      .on("presence", { event: "join" }, () => {
        broadcast(roomStateRef.current);
        sendPresenterNow();
      })
      .on("broadcast", { event: "hello" }, ({ payload }) => {
        broadcast(roomStateRef.current);
        sendPresenterNow();
        const id = (payload as { id?: string })?.id;
        const data = id ? privateRef.current.get(id) : undefined;
        if (id && data)
          ch.send({
            type: "broadcast",
            event: "private",
            payload: { to: id, data },
          });
      })
      // وقت الإيقاف المؤقت ما نستقبل أفعال الجوالات
      .on("broadcast", { event: "action" }, ({ payload }) => {
        if (isPaused()) return;
        activityRef.current = Date.now();
        log.action(payload as PlayerAction & Record<string, unknown>);
        actionRef.current?.(payload as PlayerAction);
      })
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
  }, [code, broadcast, sendPresenterNow, log]);

  useEffect(() => {
    if (conn === "live") broadcast(roomState);
  }, [roomState, conn, broadcast]);

  // اللعبة خلصت: للنتيجة (done) أو طلعوا منها (quit)
  const sessionIdRef = useRef<number | null>(null);
  const endSession = useCallback((outcome: "done" | "quit", res?: Results) => {
    const id = sessionIdRef.current;
    sessionIdRef.current = null;
    if (!id || !firebaseReady) return;
    log.end(outcome, res);
    authedPost("/api/session", { end: id, outcome }).catch(() => {});
  }, [log]);

  // إحصائيات مجهولة: أي لعبة بدأت وكم لاعب (بدون أسماء)
  useEffect(() => {
    if (status !== "playing" || !choice) return;
    if (!lab)
      track("game_start", {
        game: choice.kind,
        players: roster.length,
        screen: screenOnly,
      });
    // للوحة الإدارة: نسجّل اللعبة باسم صاحب الشاشة مع اللاعبين، ونحفظ رقمها عشان نسجّل أحداثها وكيف خلصت
    if (firebaseReady) {
      log.begin(roster);
      authedPost<{ id?: number | null }>("/api/session", {
        kind: choice.kind,
        players: roster.length,
        options: choice.options ?? null,
        code,
        lab,
        roster: roster.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, team: p.team, presenter: p.id === presenterId })),
        teams: screenOnly ? DEFAULT_TEAMS : teams,
      })
        .then((r) => {
          sessionIdRef.current = r.id ?? null;
          log.attach(r.id ?? null);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, choice?.kind]);

  // الغرف الشغالة للوحة الإدارة: الشاشة تبلّغ عن نفسها كل دقيقة وكل ما تغيّرت حالتها
  const liveRef = useRef({ status, kind: choice?.kind ?? null, players: roster.length });
  useEffect(() => {
    liveRef.current = { status, kind: status === "playing" || status === "teams" || status === "results" ? (choice?.kind ?? null) : null, players: roster.length };
  });
  useEffect(() => {
    if (lab || !firebaseReady || expired) return;
    const ping = () => authedPost("/api/live", { code, ...liveRef.current }).catch(() => {});
    ping();
    const t = setInterval(ping, 60_000);
    return () => clearInterval(t);
  }, [code, lab, status, choice?.kind, roster.length, expired]);
  useEffect(() => {
    if (status === "results" && results && !lab)
      track("game_end", { game: results.kind });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // وسط اللعبة: نحذّر قبل تحديث الشاشة لأن اللعبة الحالية بتضيع
  useEffect(() => {
    if (status !== "playing") return;
    const warn = (e: BeforeUnloadEvent) => {
      if (leavingRef.current) return; // طالع بعد التأكيد: لا نسأل مرة ثانية
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  // لو الشاشة رجعت من نوم أو رجع النت: نرسل الحالة من جديد للكل
  useEffect(() => {
    const revive = () => {
      if (document.visibilityState !== "visible") return;
      const ch = channelRef.current;
      if (ch?.state === "joined") {
        void ch.track({ role: "host", id: deviceId() } satisfies Meta);
        broadcast(roomStateRef.current);
        sendPresenterNow();
      }
    };
    document.addEventListener("visibilitychange", revive);
    window.addEventListener("online", revive);
    return () => {
      document.removeEventListener("visibilitychange", revive);
      window.removeEventListener("online", revive);
    };
  }, [broadcast, sendPresenterNow]);

  const ctx: HostContext = {
    players: screenOnly ? NO_PLAYERS : gamers,
    teams: screenOnly ? DEFAULT_TEAMS : teams,
    presenterId: screenOnly ? null : presenterId,
    screenOnly,
    publish: useCallback(
      (g: GameState) => {
        setGame(g);
        log.game(g);
      },
      [log],
    ),
    onAction: useCallback((h) => {
      actionRef.current = h;
    }, []),
    sendPresenter: useCallback(
      (payload) => {
        presenterMsgRef.current = payload;
        sendPresenterNow();
      },
      [sendPresenterNow],
    ),
    sendPrivate: useCallback((to: string, data: PrivateData) => {
      privateRef.current.set(to, data);
      channelRef.current?.send({
        type: "broadcast",
        event: "private",
        payload: { to, data },
      });
    }, []),
    finish: useCallback((r: Results) => {
      endSession("done", r);
      setNight((n) => addResults(n, r));
      setResults(r);
      setGame(null);
      setStatus("results");
    }, [endSession]),
    quit: useCallback(() => {
      endSession("quit");
      setGame(null);
      setChoice(null);
      setStatus("picking");
    }, [endSession]),
  };

  /** الخروج وسط اللعبة: نبلّغ الجوالات إن الغرفة تسكّرت، وننسى الغرفة عشان المرة الجاية تبدأ جديدة */
  const closeRoom = useCallback(async () => {
    leavingRef.current = true;
    endSession("quit");
    if (firebaseReady && !lab) authedPost("/api/live", { code, gone: true }).catch(() => {});
    const ch = channelRef.current;
    sessionStorage.removeItem("qadaa-host");
    sessionStorage.removeItem(TEAMS_KEY);
    sessionStorage.removeItem(NIGHT_KEY);
    if (ch) {
      await Promise.race([
        ch.send({ type: "broadcast", event: "closed", payload: {} }),
        new Promise((r) => setTimeout(r, 1500)),
      ]).catch(() => {});
    }
  }, [endSession, code, lab]);
  // إقفال تلقائي: ٣٠ دقيقة بدون ما أحد يدخل أو يضغط شي (على الشاشة أو الجوالات)، وتنبيه قبلها بدقيقتين
  useEffect(() => {
    activityRef.current = Date.now();
    // كل مرحلة جديدة تبدأ من أعلى الصفحة
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [status]);
  useEffect(() => {
    if (lab || expired) return;
    // للتجربة: ?idle=60 يخلّي المدة دقيقة بدل نص ساعة
    const test = Number(new URLSearchParams(location.search).get("idle")) * 1000;
    const closeAfter = test > 0 ? test : IDLE_CLOSE;
    const warnAt = Math.min(IDLE_WARN, closeAfter / 2);
    const bump = () => {
      activityRef.current = Date.now();
      setIdle(null);
    };
    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    const t = setInterval(() => {
      const left = closeAfter - (Date.now() - activityRef.current);
      if (left <= 0) {
        setIdle(null);
        setExpired(true);
        void closeRoom().then(() => channelRef.current?.unsubscribe());
      } else if (left <= warnAt) setIdle({ warn: true, left });
      else setIdle((v) => (v ? null : v));
    }, 5000);
    return () => {
      clearInterval(t);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
    };
  }, [lab, expired, closeRoom]);

  // لو المتصفح رجّع الصفحة القديمة من ذاكرته (زر الرجوع) بعد الخروج: نحمّلها من جديد بغرفة جديدة
  useEffect(() => {
    const back = (e: PageTransitionEvent) => {
      if (e.persisted && leavingRef.current) window.location.reload();
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  const guard = useMemo(
    () => ({
      active: status === "playing" || status === "teams",
      onLeave: closeRoom,
    }),
    [status, closeRoom],
  );

  // الإيقاف المؤقت: بس وسط اللعبة، ويرجع يشتغل لما تخلص أو تتغير
  useEffect(() => {
    if (status !== "playing") setPaused(false);
  }, [status]);
  const pauseCtl = useMemo(
    () =>
      status === "playing"
        ? { paused, toggle: () => setPaused(!isPaused()) }
        : null,
    [status, paused],
  );

  // مين دخل ومين انقطع وسط اللعبة: للسجل
  const seenRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (status !== "playing") {
      seenRef.current = null;
      return;
    }
    const now = new Set(present.map((p) => p.id));
    const before = seenRef.current;
    seenRef.current = now;
    if (!before) return;
    for (const p of present) if (!before.has(p.id)) log.presence("join", p);
    for (const id of before) if (!now.has(id)) {
      const p = roster.find((r) => r.id === id);
      if (p) log.presence("leave", p);
    }
  }, [present, status, roster, log]);

  // اللاعبين وقت بداية اللعبة: عشان نعرف مين انقطع ونطمّن إنه يقدر يرجع
  const missing =
    status === "playing"
      ? roster.filter((r) => !present.some((p) => p.id === r.id))
      : [];
  // إشعار الانقطاع: يطلع ٥ ثواني بس لكل واحد ينقطع، عشان ما يغطي أزرار اللعبة
  const [dropped, setDropped] = useState<string | null>(null);
  const announcedRef = useRef(new Set<string>());
  const missingKey = missing.map((m) => m.id).join(",");
  useEffect(() => {
    const gone = new Set(missingKey ? missingKey.split(",") : []);
    // اللي رجع ننساه، عشان لو انقطع مرة ثانية يطلع الإشعار من جديد
    for (const id of announcedRef.current) if (!gone.has(id)) announcedRef.current.delete(id);
    const fresh = roster.filter((r) => gone.has(r.id) && !announcedRef.current.has(r.id));
    if (!fresh.length) return;
    for (const r of fresh) announcedRef.current.add(r.id);
    const t = setTimeout(() => setDropped(fresh.map((m) => `${m.emoji} ${m.name}`).join("، ")), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingKey]);
  useEffect(() => {
    if (!dropped) return;
    const t = setTimeout(() => setDropped(null), 5000);
    return () => clearTimeout(t);
  }, [dropped]);

  const wrap = (el: React.ReactNode) => (
    <LeaveGuard value={guard}>
      <PauseCtl value={pauseCtl}>
        <div className="flex">
          {/* كل خطوة (الانتظار، الاختيار، الفرق، اللعبة، النتيجة) تدخل بحركة خفيفة */}
          <div key={`${status}-${intro > 0 ? "intro" : ""}`} className="anim-in min-w-0 flex-1 overflow-x-clip">
            {el}
          </div>
          {lab && <TestLab code={code} pin={pin} />}
        </div>
        {paywall && <Paywall game={paywall} onClose={() => setPaywall(null)} />}
        {idle?.warn && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-coffee/60 p-6">
            <div className="pop-in flex max-w-[520px] flex-col items-center gap-3 rounded-[28px] bg-paper px-8 py-7 text-center shadow-xl">
              <Dallool mood="think" className="h-[150px] w-[127px]" />
              <div className="font-display text-4xl">فيه أحد هنا؟ 👀</div>
              <p className="text-xl leading-relaxed">
                الغرفة صار لها نص ساعة بدون لعب، وبتتسكّر بعد{" "}
                <b>{idle.left > 60_000 ? "دقيقتين" : "أقل من دقيقة"}</b>.
              </p>
              <button
                type="button"
                onClick={() => {
                  activityRef.current = Date.now();
                  setIdle(null);
                }}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white"
              >
                لا، نكمّل ⏯️
              </button>
            </div>
          </div>
        )}
        {dropped && (
          <div className="pop-in fixed bottom-4 start-4 z-40 max-w-[420px] rounded-[20px] bg-coffee px-5 py-3 text-paper shadow-lg">
            <span className="font-bold">📴 انقطع: {dropped}</span>
            <span className="block text-sm opacity-80">
              يفتحون الموقع من نفس الجوال ويرجعون للعبة تلقائياً
            </span>
          </div>
        )}
      </PauseCtl>
    </LeaveGuard>
  );

  if (expired) {
    return (
      <main className="mx-auto flex min-h-[90vh] max-w-[640px] flex-col items-center justify-center gap-4 px-6 text-center">
        <Dallool mood="think" className="h-[230px] w-[195px]" />
        <h1 className="font-display text-5xl">الغرفة تسكّرت 😴</h1>
        <p className="text-xl leading-relaxed">صار لها نص ساعة بدون ما أحد يلعب، فسكّرناها. تبون تكمّلون؟ افتحوا غرفة جديدة.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white"
        >
          افتح غرفة جديدة 🎲
        </button>
      </main>
    );
  }

  if (status === "lobby") {
    return wrap(
      <LobbyView
        code={code}
        pin={pin}
        origin={origin}
        conn={conn}
        players={players}
        presenterId={presenterId}
        onStart={() => {
          setScreenOnly(false);
          setStatus("picking");
        }}
        onScreenOnly={() => {
          setScreenOnly(true);
          setStatus("picking");
        }}
      />,
    );
  }

  if (status === "picking") {
    return wrap(
      <GamePicker
        code={code}
        players={gamers}
        screenOnly={screenOnly}
        night={nightSummary}
        onNight={() => setStatus("night")}
        onBack={() => {
          setScreenOnly(false);
          setStatus("lobby");
        }}
        onChoose={async (c) => {
          if (!(await mayPlay(c.kind))) return;
          setChoice(c);
          setResults(null);
          if (screenOnly) {
            setRoster([]);
            play();
          } else if (needsTeams(c)) setStatus("teams");
          else {
            setRoster(players);
            play();
          }
        }}
      />,
    );
  }

  if (status === "teams" && choice) {
    return wrap(
      <TeamSetup
        code={code}
        gameTitle={GAME_TITLES[choice.kind]}
        players={gamers}
        teams={teams}
        presenter={presenter}
        minPerTeam={TEAM_GAMES[choice.kind] ?? 1}
        onRename={(id, name) =>
          setTeams((t) => t.map((x) => (x.id === id ? { ...x, name } : x)))
        }
        onMove={(playerId, team) =>
          setAssign((a) => ({ ...a, [playerId]: team }))
        }
        onShuffle={() => {
          const ids = gamers.map((p) => p.id).sort(() => Math.random() - 0.5);
          setAssign((a) => ({
            ...a,
            ...Object.fromEntries(ids.map((id, i) => [id, i % 2 ? "b" : "a"])),
          }));
        }}
        onStart={() => {
          setRoster(players);
          play();
        }}
        onBack={() => {
          setChoice(null);
          setStatus("picking");
        }}
      />,
    );
  }

  if (status === "playing" && intro > 0 && choice) {
    const g = GAME_LIST.find((x) => x.scene === choice.kind);
    return wrap(<Countdown key={intro} n={intro} title={g ? `${g.emoji} ${g.name}` : "جاهزين؟"} onTick={() => setIntro((v) => v - 1)} />);
  }
  if (status === "playing" && choice?.kind === "fastest") {
    return wrap(
      <FastestHost
        ctx={ctx}
        code={code}
        category={choice.category}
        options={choice.options}
      />,
    );
  }
  if (status === "playing" && choice?.kind === "board") {
    return wrap(
      <BoardHost
        ctx={ctx}
        code={code}
        categories={choice.categories}
        options={choice.options}
      />,
    );
  }

  if (status === "playing" && choice?.kind === "outsider") {
    return wrap(
      <OutsiderHost
        ctx={ctx}
        code={code}
        categoryId={choice.categoryId}
        options={choice.options}
      />,
    );
  }
  if (status === "playing" && choice?.kind === "taboo") {
    return wrap(<TabooHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "top10") {
    return wrap(<Top10Host ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "codenames") {
    return wrap(
      <CodenamesHost ctx={ctx} code={code} options={choice.options} />,
    );
  }
  if (status === "playing" && choice?.kind === "hive") {
    return wrap(<HiveHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "mafia") {
    return wrap(<MafiaHost ctx={ctx} code={code} options={choice.options} />);
  }

  if (status === "playing" && choice?.kind === "draw") {
    return wrap(<DrawHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "whois") {
    return wrap(<WhoisHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "color") {
    return wrap(<ColorHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "guess") {
    return wrap(<GuessHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "geo") {
    return wrap(<GeoHost ctx={ctx} code={code} options={choice.options} />);
  }

  if (status === "playing" && choice?.kind === "funny") {
    return wrap(<FunnyHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "wave") {
    return wrap(<WaveHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "password") {
    return wrap(<PasswordHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "trap") {
    return wrap(<TrapHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "lies") {
    return wrap(<LiesHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "letters") {
    return wrap(<LettersHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "baloot") {
    return wrap(<BalootHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "uno") {
    return wrap(<UnoHost ctx={ctx} code={code} options={choice.options} />);
  }
  if (status === "playing" && choice?.kind === "emoji") {
    return wrap(<EmojiHost ctx={ctx} code={code} options={choice.options} />);
  }

  if (status === "playing" && choice?.kind === "proverb") {
    return wrap(<ProverbHost ctx={ctx} code={code} options={choice.options} />);
  }

  if (status === "results" && results) {
    return wrap(
      <ResultsHost
        results={results}
        teams={screenOnly ? DEFAULT_TEAMS : teams}
        night={nightSummary}
        onNight={() => setStatus("night")}
        onAgain={() => {
          setResults(null);
          setChoice(null);
          setStatus("picking");
        }}
        onReplay={async () => {
          if (choice && !(await mayPlay(choice.kind))) return;
          // نفس اللعبة والإعدادات والفرق. لو فيه أحد جديد ما له فريق نروح للتوزيع
          setResults(null);
          const newcomer =
            !screenOnly &&
            choice &&
            needsTeams(choice) &&
            gamers.some((p) => !assign[p.id]);
          if (newcomer) setStatus("teams");
          else {
            setRoster(screenOnly ? [] : players);
            play();
          }
        }}
      />,
    );
  }

  if (status === "night") {
    return wrap(
      <NightHost
        night={nightSummary}
        code={code}
        onContinue={() => {
          setResults(null);
          setChoice(null);
          setStatus("picking");
        }}
        onNew={() => {
          setNight(emptyNight());
          setResults(null);
          setChoice(null);
          setStatus("picking");
        }}
      />,
    );
  }

  return null;
}

/** شاشة ٣-٢-١ قبل اللعبة. كل رقم يظهر ثانية وبعدين onTick */
function Countdown({ n, title, onTick }: { n: number; title: string; onTick: () => void }) {
  useEffect(() => {
    if (n === 1) sfx.go();
    else sfx.count();
  }, [n]);
  useEffect(() => {
    const t = setTimeout(onTick, 900);
    return () => clearTimeout(t);
  }, [onTick]);
  const labels = ["", "يلا! 🎉", "٢", "٣"];
  return (
    <main className="flex min-h-[80vh] flex-col items-center justify-center gap-6 text-center">
      <div className="font-display text-4xl opacity-80">{title}</div>
      <div className="pop-in font-display text-[180px] leading-none text-shemagh">{labels[n]}</div>
      <div className="text-2xl opacity-70">جهّزوا جوالاتكم 📱</div>
    </main>
  );
}
