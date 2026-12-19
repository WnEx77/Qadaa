"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";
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
import TeamSetup from "./TeamSetup";

export type Conn = "connecting" | "live" | "error";

/** رمز الغرفة ورمز المقدّم: ينحفظون للتبويب عشان التحديث ما يغيّرهم */
function loadOrCreateRoom() {
  const saved = sessionStorage.getItem("qadaa-host");
  if (saved) return JSON.parse(saved) as { code: string; pin: string };
  const fresh = { code: randomDigits(4), pin: randomDigits(4) };
  sessionStorage.setItem("qadaa-host", JSON.stringify(fresh));
  return fresh;
}

/** توزيع الفرق وأسماؤها: ينحفظون للتبويب عشان تحديث الشاشة ما يلخبطهم */
const TEAMS_KEY = "qadaa-host-teams";
function loadTeams(): { teams: Team[]; assign: Record<string, TeamId> } {
  try {
    const saved = JSON.parse(sessionStorage.getItem(TEAMS_KEY) ?? "null");
    if (saved?.teams?.length === 2 && saved.assign) return saved;
  } catch {}
  return { teams: DEFAULT_TEAMS, assign: {} };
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
};

export default function HostApp() {
  use(browser("رمز الغرفة ينولد وينحفظ في المتصفح."));
  const [{ code, pin }] = useState(loadOrCreateRoom);
  const [origin] = useState(() => window.location.origin);
  const [conn, setConn] = useState<Conn>("connecting");
  const [present, setPresent] = useState<PlayerPresence[]>([]);
  const [saved] = useState(loadTeams);
  const [teams, setTeams] = useState<Team[]>(saved.teams);
  const [assign, setAssign] = useState<Record<string, TeamId>>(saved.assign);
  useEffect(() => {
    sessionStorage.setItem(TEAMS_KEY, JSON.stringify({ teams, assign }));
  }, [teams, assign]);
  const [status, setStatus] = useState<RoomState["status"]>("lobby");
  const [choice, setChoice] = useState<GameChoice | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const actionRef = useRef<((a: PlayerAction) => void) | null>(null);
  const presenterMsgRef = useRef<{ question: string; answer: string } | null>(null);
  const privateRef = useRef(new Map<string, PrivateData>());

  /** اللاعبين مع فرقهم حسب توزيع الشاشة */
  const players: PlayerMeta[] = useMemo(
    () => present.map((p) => ({ ...p, team: assign[p.id] ?? "a" })),
    [present, assign],
  );

  const presenterId = useMemo(() => players.find((p) => p.pin === pin)?.id ?? null, [players, pin]);

  const roomState: RoomState = useMemo(
    () => ({ status, gameKind: choice?.kind ?? null, teams, assign, presenterId, game, results }),
    [status, choice, teams, assign, presenterId, game, results],
  );
  const roomStateRef = useRef(roomState);
  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  const broadcast = useCallback((state: RoomState) => {
    channelRef.current?.send({ type: "broadcast", event: "room", payload: state });
  }, []);

  const sendPresenterNow = useCallback(() => {
    const id = roomStateRef.current.presenterId;
    channelRef.current?.send({
      type: "broadcast",
      event: "presenter",
      payload: { to: id, ...(presenterMsgRef.current ?? { question: null, answer: null }) },
    });
  }, []);

  useEffect(() => {
    const ch = supabase().channel(channelName(code), {
      config: { presence: { key: "host" }, broadcast: { self: false } },
    });
    channelRef.current = ch;

    ch.on("presence", { event: "sync" }, () => {
      const all = flattenPresence(ch.presenceState<Meta>() as unknown as Record<string, Meta[]>);
      const list = all.filter((m): m is PlayerPresence => m.role === "player");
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
        if (id && data) ch.send({ type: "broadcast", event: "private", payload: { to: id, data } });
      })
      .on("broadcast", { event: "action" }, ({ payload }) => actionRef.current?.(payload as PlayerAction))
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
  }, [code, broadcast, sendPresenterNow]);

  useEffect(() => {
    if (conn === "live") broadcast(roomState);
  }, [roomState, conn, broadcast]);

  const ctx: HostContext = {
    players,
    teams,
    presenterId,
    publish: setGame,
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
      channelRef.current?.send({ type: "broadcast", event: "private", payload: { to, data } });
    }, []),
    finish: useCallback((r: Results) => {
      setResults(r);
      setGame(null);
      setStatus("results");
    }, []),
    quit: useCallback(() => {
      setGame(null);
      setChoice(null);
      setStatus("picking");
    }, []),
  };

  if (status === "lobby") {
    return (
      <LobbyView
        code={code}
        pin={pin}
        origin={origin}
        conn={conn}
        players={players}
        presenterId={presenterId}
        onStart={() => setStatus("picking")}
      />
    );
  }

  if (status === "picking") {
    return (
      <GamePicker
        code={code}
        players={players}
        onBack={() => setStatus("lobby")}
        onChoose={(c) => {
          setChoice(c);
          setResults(null);
          setStatus(TEAM_GAMES[c.kind] !== undefined ? "teams" : "playing");
        }}
      />
    );
  }

  if (status === "teams" && choice) {
    return (
      <TeamSetup
        code={code}
        gameTitle={GAME_TITLES[choice.kind]}
        players={players}
        teams={teams}
        presenterId={presenterId}
        minPerTeam={TEAM_GAMES[choice.kind] ?? 1}
        onRename={(id, name) => setTeams((t) => t.map((x) => (x.id === id ? { ...x, name } : x)))}
        onMove={(playerId, team) => setAssign((a) => ({ ...a, [playerId]: team }))}
        onShuffle={() => {
          const ids = present.map((p) => p.id).sort(() => Math.random() - 0.5);
          setAssign((a) => ({ ...a, ...Object.fromEntries(ids.map((id, i) => [id, i % 2 ? "b" : "a"])) }));
        }}
        onStart={() => setStatus("playing")}
        onBack={() => {
          setChoice(null);
          setStatus("picking");
        }}
      />
    );
  }

  if (status === "playing" && choice?.kind === "fastest") {
    return <FastestHost ctx={ctx} code={code} category={choice.category} />;
  }
  if (status === "playing" && choice?.kind === "board") {
    return <BoardHost ctx={ctx} code={code} categories={choice.categories} />;
  }

  if (status === "playing" && choice?.kind === "outsider") {
    return <OutsiderHost ctx={ctx} code={code} categoryId={choice.categoryId} />;
  }
  if (status === "playing" && choice?.kind === "taboo") {
    return <TabooHost ctx={ctx} code={code} />;
  }
  if (status === "playing" && choice?.kind === "top10") {
    return <Top10Host ctx={ctx} code={code} />;
  }
  if (status === "playing" && choice?.kind === "codenames") {
    return <CodenamesHost ctx={ctx} code={code} />;
  }
  if (status === "playing" && choice?.kind === "hive") {
    return <HiveHost ctx={ctx} code={code} />;
  }
  if (status === "playing" && choice?.kind === "mafia") {
    return <MafiaHost ctx={ctx} code={code} />;
  }

  if (status === "results" && results) {
    return (
      <ResultsHost
        results={results}
        teams={teams}
        onAgain={() => {
          setResults(null);
          setChoice(null);
          setStatus("picking");
        }}
      />
    );
  }

  return null;
}
