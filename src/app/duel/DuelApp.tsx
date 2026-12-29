"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import { useAccount } from "@/components/SignInGate";
import {
  type BotLevel,
  BOT_NAMES, DUEL_ONLINE,
  type DuelAction,
  type DuelPlayer,
  type DuelState,
  INTRO_MS,
  REVEAL_MS,
  ROUNDS,
  ROUND_MS,
  type RoundItem,
  TOP10_STRIKES,
  WAIT_BOT_MS,
  botPlan,
  botReaction,
  botTop10,
  emojiRight,
  loadRounds,
  newState,
  resolveVote,
  scoreRound,
  top10Slot,
  DUEL_GAMES,
  UNO_RULES,
  botUno,
  unoPub,
} from "@/lib/duel";
import { type UnoColor, UnoTable } from "@/lib/uno";
import { AVATARS, supabase } from "@/lib/room";
import { sfx } from "@/lib/sound";
import DuelMatch from "./DuelViews";

const LOBBY = "qadaa-duel-lobby";
const matchChannel = (id: string) => `qadaa-duel-${id}`;
/** كل تبويب له رقم، عشان تقدر تجرّب بتبويبين بنفس الحساب */
const TAB = Math.random().toString(36).slice(2, 8);

type Me = DuelPlayer;
type Found = { matchId: string; leader: boolean; opp: DuelPlayer };

function useMe(): Me | null {
  const { user } = useAccount();
  const [emoji] = useState(() => {
    try {
      const saved = localStorage.getItem("qadaa-duel-emoji");
      if (saved) return saved;
      const e = AVATARS[Math.floor(Math.random() * AVATARS.length)];
      localStorage.setItem("qadaa-duel-emoji", e);
      return e;
    } catch {
      return "😎";
    }
  });
  if (!user) return null;
  const name = (user.displayName || user.email?.split("@")[0] || "لاعب").slice(0, 18);
  return { id: `${user.uid.slice(0, 12)}-${TAB}`, name, emoji };
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export default function DuelApp() {
  const me = useMe();
  const [mode, setMode] = useState<"home" | "search" | "match">("home");
  const [found, setFound] = useState<Found | null>(null);

  if (!me) return null;

  const playBot = (level: BotLevel) => {
    setFound({
      matchId: `bot-${Date.now()}`,
      leader: true,
      opp: { id: `bot-${level}`, name: `دلّول (${BOT_NAMES[level]})`, emoji: "🤖", bot: level },
    });
    setMode("match");
  };

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-4 px-4 pb-8">
      {mode === "home" && (DUEL_ONLINE ? <Home me={me} onSearch={() => setMode("search")} onBot={playBot} /> : <BotHome me={me} onBot={playBot} />)}
      {mode === "search" && (
        <Search
          me={me}
          onFound={(f) => {
            setFound(f);
            setMode("match");
          }}
          onBot={playBot}
          onCancel={() => setMode("home")}
        />
      )}
      {mode === "match" && found && (
        <Match
          key={found.matchId}
          me={me}
          found={found}
          onNewOpponent={() => {
            setFound(null);
            setMode(DUEL_ONLINE ? "search" : "home");
          }}
          onBot={playBot}
          onHome={() => {
            setFound(null);
            setMode("home");
          }}
        />
      )}
    </main>
  );
}

function Home({ me, onSearch, onBot }: { me: Me; onSearch: () => void; onBot: (l: BotLevel) => void }) {
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <Dallool mood="happy" className="h-[200px] w-[170px]" />
      <h1 className="font-display text-5xl">⚔️ واحد ضد واحد</h1>
      <p className="text-lg leading-relaxed">
        تلعب ضد شخص عشوائي من جوالك. تصوّتون على اللعبة، و{DUEL_GAMES.filter((g) => !g.adminOnly).length.toLocaleString("ar-SA")} ألعاب تختارون منها.
      </p>
      <p className="rounded-full bg-white px-4 py-2 text-lg">
        تلعب باسم: {me.emoji} <b>{me.name}</b>
      </p>
      <button
        type="button"
        onClick={() => {
          sfx.pop();
          onSearch();
        }}
        className="h-16 w-full rounded-[22px] bg-shemagh font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] active:translate-y-1 active:shadow-none"
      >
        🔎 دوّر لي خصم
      </button>
      <BotButtons onBot={onBot} />
    </div>
  );
}

/** «طفشان؟ العب مع دلّول»: ضد الكمبيوتر بس (لين يرجع اللعب ضد الناس) */
function BotHome({ me, onBot }: { me: Me; onBot: (l: BotLevel) => void }) {
  const looks: Record<BotLevel, string> = { 1: "bg-mint", 2: "bg-saffron", 3: "bg-rose" };
  const notes: Record<BotLevel, string> = { 1: "يغلط كثير 😅", 2: "يعطيك تحدي", 3: "ما يرحم 😤" };
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <Dallool mood="happy" className="h-[200px] w-[170px]" />
      <h1 className="font-display text-5xl leading-tight">طفشان؟ العب مع دلّول</h1>
      <p className="text-lg leading-relaxed">
        من جوالك بس، بدون تلفزيون ولا ربع. تختارون اللعبة بالتصويت، والأعلى نقاط يكسب.
      </p>
      <p className="rounded-full bg-white px-4 py-2 text-lg">
        تلعب باسم: {me.emoji} <b>{me.name}</b>
      </p>
      <p className="font-bold">اختار مستوى دلّول:</p>
      <div className="flex w-full flex-col gap-3">
        {([1, 2, 3] as BotLevel[]).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => {
              sfx.pop();
              onBot(l);
            }}
            className={`flex h-16 items-center justify-between rounded-[22px] px-6 text-start ${looks[l]}`}
          >
            <span className="font-display text-3xl">{BOT_NAMES[l]}</span>
            <span className="text-lg">{notes[l]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function BotButtons({ onBot }: { onBot: (l: BotLevel) => void }) {
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="opacity-70">أو العب ضد دلّول 🤖 (كمبيوتر):</p>
      <div className="grid grid-cols-3 gap-2">
        {([1, 2, 3] as BotLevel[]).map((l) => (
          <button key={l} type="button" onClick={() => onBot(l)} className="rounded-[18px] bg-white py-3 text-lg font-bold">
            {BOT_NAMES[l]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** with/mid: لقى خصم، ويبقى معلن شوي عشان الثاني يشوفه لو فاته */
type LobbyEntry = { v: 1; id: string; name: string; emoji: string; at: number; with?: string; mid?: string; lead?: string };

/** البحث: كل اللي ينتظرون بنفس القناة، والأقدم يتقابل مع اللي بعده */
function Search({ me, onFound, onBot, onCancel }: { me: Me; onFound: (f: Found) => void; onBot: (l: BotLevel) => void; onCancel: () => void }) {
  const [since] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  const [count, setCount] = useState(0);
  const done = useRef(false);
  const foundRef = useRef(onFound);
  useEffect(() => {
    foundRef.current = onFound;
  }, [onFound]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const ch = supabase().channel(LOBBY, { config: { presence: { key: me.id } } });
    const at = Date.now();
    ch.on("presence", { event: "sync" }, () => {
      if (done.current) return;
      const every = Object.values(ch.presenceState<LobbyEntry>())
        .map((a) => a[0])
        .filter((e): e is LobbyEntry & { presence_ref: string } => e?.v === 1);
      // أحد لقاني قبل ما أشوفه
      const claim = every.find((e) => e.with === me.id && e.mid);
      if (claim) {
        done.current = true;
        sfx.buzz();
        foundRef.current({ matchId: claim.mid!, leader: claim.lead === me.id, opp: { id: claim.id, name: claim.name, emoji: claim.emoji } });
        return;
      }
      const all = every.filter((e) => !e.with).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
      setCount(Math.max(0, all.length - 1));
      const i = all.findIndex((e) => e.id === me.id);
      if (i < 0) return;
      const j = i % 2 === 0 ? i + 1 : i - 1;
      const o = all[j];
      if (!o) return;
      const [first, second] = i < j ? [all[i], o] : [o, all[i]];
      const mid = `${first.id}_${second.id}_${first.at}`.replace(/[^a-zA-Z0-9_-]/g, "");
      done.current = true;
      sfx.buzz();
      // نعلن إننا تقابلنا، عشان لو الثاني فاته التحديث
      void ch.track({ v: 1, id: me.id, name: me.name, emoji: me.emoji, at, with: o.id, mid, lead: first.id } satisfies LobbyEntry);
      foundRef.current({ matchId: mid, leader: first.id === me.id, opp: { id: o.id, name: o.name, emoji: o.emoji } });
    }).subscribe(async (s) => {
      if (s === "SUBSCRIBED") await ch.track({ v: 1, id: me.id, name: me.name, emoji: me.emoji, at } satisfies LobbyEntry);
    });
    return () => {
      // نطلع من الانتظار بعد شوي، عشان خصمنا يلحق يشوف إننا تقابلنا
      setTimeout(
        () => {
          void ch.untrack();
          void supabase().removeChannel(ch);
        },
        done.current ? 8000 : 0,
      );
    };
  }, [me.id, me.name, me.emoji]);

  const waited = now - since;
  return (
    <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <Dallool mood="think" className="h-[200px] w-[170px] animate-pulse" />
      <h1 className="font-display text-4xl">ندوّر لك خصم… 🔎</h1>
      <p className="text-lg">⏱️ {Math.floor(waited / 1000).toLocaleString("ar-SA")} ثانية</p>
      {count > 0 && <p className="opacity-70">فيه {count.toLocaleString("ar-SA")} ينتظرون غيرك</p>}
      {waited >= WAIT_BOT_MS && (
        <div className="pop-in w-full rounded-[24px] bg-white/70 p-4">
          <p className="mb-2 font-bold">طوّلنا؟ 😅 العب ضد دلّول وبنكمّل ندوّر لك</p>
          <BotButtons onBot={onBot} />
        </div>
      )}
      <button type="button" onClick={onCancel} className="opacity-70 underline-offset-4 hover:underline">
        إلغاء
      </button>
    </div>
  );
}

// ───────────────────────────── المباراة ─────────────────────────────

export type MatchApi = {
  state: DuelState | null;
  me: Me;
  opp: DuelPlayer;
  /** الوقت حسب ساعة المدير */
  clock: () => number;
  act: (a: DuelAction) => void;
  react: (e: string) => void;
  reactions: { id: number; from: string; e: string }[];
  /** رسالة لي بس (مثلاً «لا، مو هي») */
  flash: { text: string; n: number } | null;
  opponentLeft: boolean;
  lost: boolean;
};

function Match({
  me,
  found,
  onNewOpponent,
  onBot,
  onHome,
}: {
  me: Me;
  found: Found;
  onNewOpponent: () => void;
  onBot: (l: BotLevel) => void;
  onHome: () => void;
}) {
  const { opp, leader, matchId } = found;
  const bot = opp.bot ?? null;
  const players: DuelPlayer[] = leader ? [me, opp] : [opp, me];

  const [state, setState] = useState<DuelState | null>(null);
  const st = useRef<DuelState | null>(null);
  const ch = useRef<RealtimeChannel | null>(null);
  const offset = useRef(0);
  const items = useRef<RoundItem[] | null>(null);
  const loadFor = useRef<string | null>(null);
  const answers = useRef<Record<string, unknown>>({});
  const roundStart = useRef(0);
  const botTimer = useRef<{ at: number; run: () => void } | null>(null);
  /** أونو: الطاولة عند المدير بس */
  const unoT = useRef<UnoTable | null>(null);
  const [reactions, setReactions] = useState<MatchApi["reactions"]>([]);
  const [flash, setFlash] = useState<MatchApi["flash"]>(null);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(t);
  }, [flash]);
  const [opponentLeft, setOpponentLeft] = useState(false);
  const [lost, setLost] = useState(false);
  // تتعرّف هنا عشان الدوال اللي تحت تقدر تستخدمها
  const onActionRef = useRef<(from: string, a: DuelAction) => void>(() => {});
  const opponentLeftRef = useRef(false);

  const clock = useCallback(() => Date.now() + (leader ? 0 : offset.current), [leader]);

  const showReaction = useCallback((from: string, e: string) => {
    const id = Math.random();
    setReactions((r) => [...r.slice(-5), { id, from, e }]);
    setTimeout(() => setReactions((r) => r.filter((x) => x.id !== id)), 2600);
  }, []);

  // ── المدير: يحدّث الحالة ويرسلها ──
  const publish = useCallback((next: DuelState) => {
    const s = { ...next, seq: (st.current?.seq ?? 0) + 1, now: Date.now() };
    st.current = s;
    setState(s);
    void ch.current?.send({ type: "broadcast", event: "state", payload: s });
  }, []);
  const sendFlash = useCallback(
    (to: string, text: string) => {
      if (to === me.id) setFlash({ text, n: Math.random() });
      else void ch.current?.send({ type: "broadcast", event: "flash", payload: { to, text } });
    },
    [me.id],
  );

  const scheduleBotTop10 = useCallback(
    (r: number) => {
    const s = st.current;
    const item = items.current?.[r];
    if (!bot || !s?.pub || !item) return;
    const move = botTop10(bot, s.pub, item.secret);
    botTimer.current = { at: Date.now() + move.afterMs, run: () => onActionRef.current(opp.id, { type: "answer", round: r, value: move.text }) };
    },
    [bot, opp.id],
  );

  /** أونو: لو الدور على دلّول (أو خصمه نسي «باقي وحدة») يتحرك بعد شوي */
  const scheduleBotUno = useCallback(
    (r: number) => {
      const t = unoT.current;
      if (!bot || !t || t.winner) return;
      const humanExposed = t.exposed === me.id;
      if (t.turn !== opp.id && !humanExposed) return;
      const delay = 1000 * (humanExposed && t.turn !== opp.id ? rand(1.2, 3.5) : bot === 1 ? rand(1.5, 4) : rand(1.2, 3));
      botTimer.current = {
        at: Date.now() + delay,
        run: () => {
          const tt = unoT.current;
          if (!tt || tt.winner) return;
          if (tt.turn !== opp.id && tt.exposed !== me.id) return;
          const move = botUno(bot, tt, opp.id, me.id);
          if (tt.turn !== opp.id && move.act !== "catch") return;
          onActionRef.current(opp.id, { type: "answer", round: r, value: move });
        },
      };
    },
    [bot, opp.id, me.id],
  );

  const startRound = useCallback(
    (r: number) => {
      const s = st.current;
      const list = items.current;
      if (!s || !list?.[r]) return;
      const item = list[r];
      const now = Date.now();
      answers.current = {};
      roundStart.current = now;
      let pub = structuredClone(item.pub);
      if (pub.kind === "top10") {
        // الدور يبدأ مرة عند هذا ومرة عند الثاني
        pub = { ...pub, turn: s.players[r % 2].id, strikes: Object.fromEntries(s.players.map((p) => [p.id, 0])) };
      }
      if (pub.kind === "uno") {
        const ids = s.players.map((p) => p.id);
        const nameOf = (id: string) => s.players.find((p) => p.id === id)?.name ?? "";
        // للتجربة: ‎?h=2 يوزّع ورقتين بس عشان الجولة تخلص بسرعة
        const h = Math.min(7, Math.max(1, Number(new URLSearchParams(window.location.search).get("h")) || 7));
        unoT.current = new UnoTable(ids, Math.floor(Math.random() * 2), UNO_RULES, nameOf, 0, h);
        pub = unoPub(unoT.current);
      }
      // ضد دلّول: بدون وقت، الجولة تخلص لما الاثنين يجاوبون
      publish({ ...s, phase: "play", round: r, roundAt: now, endsAt: bot ? null : now + ROUND_MS[s.game!], done: [], pub, pts: null });
      sfx.whoosh?.();
      botTimer.current = null;
      if (bot && s.game !== "top10" && s.game !== "uno") {
        const plan = botPlan(bot, item);
        if (plan) botTimer.current = { at: now + plan.afterMs, run: () => onActionRef.current(opp.id, { type: "answer", round: r, value: plan.value }) };
      }
      if (bot && pub.kind === "top10" && pub.turn === opp.id) scheduleBotTop10(r);
      if (bot && pub.kind === "uno") scheduleBotUno(r);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [publish, bot, opp.id],
  );


  const endRound = useCallback(() => {
    const s = st.current;
    const item = items.current?.[s?.round ?? -1];
    if (!s || !s.pub || !item || s.phase !== "play") return;
    botTimer.current = null;
    const ids = s.players.map((p) => p.id);
    const { pts, pub } = scoreRound(s.pub, item.secret, answers.current, ids);
    const scores = { ...s.scores };
    for (const id of ids) scores[id] = Math.round(((scores[id] ?? 0) + (pts[id] ?? 0)) * 10) / 10;
    publish({ ...s, phase: "reveal", pub, pts, scores, endsAt: Date.now() + REVEAL_MS, done: ids });
    if (bot) {
      const e = botReaction(pts[opp.id] ?? 0, pts[me.id] ?? 0);
      if (e) setTimeout(() => showReaction(opp.id, e), 1200);
    }
  }, [publish, bot, opp.id, me.id, showReaction]);

  /** توب ١٠: الدور للي بعده (لو عنده غلطات باقية)، أو تخلص القائمة */
  const passTurn = useCallback(
    (s: DuelState) => {
      if (!s.pub || s.pub.kind !== "top10") return;
      const pub = s.pub;
      const ids = s.players.map((p) => p.id);
      const alive = ids.filter((id) => (pub.strikes[id] ?? 0) < TOP10_STRIKES);
      if (pub.slots.every(Boolean) || !alive.length) {
        st.current = s;
        endRound();
        return;
      }
      const other = ids.find((id) => id !== pub.turn)!;
      const turn = alive.includes(other) ? other : pub.turn && alive.includes(pub.turn) ? pub.turn : alive[0];
      publish({ ...s, pub: { ...pub, turn }, endsAt: bot ? null : Date.now() + ROUND_MS.top10 });
      botTimer.current = null;
      if (bot && turn === opp.id) scheduleBotTop10(s.round);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [endRound, publish, bot, opp.id],
  );

  const finishVote = useCallback(() => {
    const s = st.current;
    if (!s || s.phase !== "vote") return;
    const { game, note } = resolveVote(s.votes);
    items.current = null;
    const key = `${s.seq}-${game}`;
    loadFor.current = key;
    loadRounds(game)
      .then((list) => {
        if (loadFor.current === key) items.current = list;
      })
      .catch(() => {
        // ما قدرنا نجيب الأسئلة: نجرّب الأسرع يكسب
        loadRounds("fastest").then((list) => {
          if (loadFor.current === key) items.current = list;
        });
      });
    publish({ ...s, phase: "intro", game, pickNote: note, rounds: ROUNDS[game], endsAt: Date.now() + INTRO_MS, round: 0 });
    sfx.whoosh?.();
  }, [publish]);

  const startVote = useCallback(
    (scoresReset: boolean) => {
      const base = newState(players, Date.now());
      const prev = st.current;
      publish({ ...base, endsAt: bot ? null : base.endsAt, scores: scoresReset || !prev ? base.scores : prev.scores });
      if (bot) {
        // للتجربة: ‎/duel?g=top10 يخلي دلّول يصوّت لنفس اللعبة
        const forced = new URLSearchParams(window.location.search).get("g");
        const pool = DUEL_GAMES.filter((g) => !g.adminOnly);
        const pick = DUEL_GAMES.find((g) => g.kind === forced)?.kind ?? pool[Math.floor(Math.random() * pool.length)].kind;
        botTimer.current = { at: Date.now() + 2000 + Math.random() * 5000, run: () => onActionRef.current(opp.id, { type: "vote", game: pick }) };
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [publish, bot, opp.id],
  );

  /** المدير يطبّق فعل لاعب */
  const onAction = useCallback(
    (from: string, a: DuelAction) => {
      const s = st.current;
      if (!s || !s.players.some((p) => p.id === from)) return;
      if (a.type === "vote" && s.phase === "vote") {
        if (!DUEL_GAMES.some((g) => g.kind === a.game)) return;
        const votes = { ...s.votes, [from]: a.game };
        const next = { ...s, votes };
        st.current = next;
        if (Object.keys(votes).length >= s.players.length) finishVote();
        else publish(next);
        return;
      }
      if (a.type === "rematch" && s.phase === "over") {
        const rematch = [...new Set([...s.rematch, from, ...(bot ? [opp.id] : [])])];
        if (rematch.length >= s.players.length) startVote(true);
        else publish({ ...s, rematch });
        return;
      }
      if (a.type === "skip") {
        if (!bot || s.phase !== "play" || a.round !== s.round || !s.pub) return;
        const pub = s.pub;
        if (pub.kind === "emoji" && pub.solved[from] === undefined) endRound();
        else if (pub.kind === "top10" && pub.turn === from)
          passTurn({ ...s, pub: { ...pub, strikes: { ...pub.strikes, [from]: (pub.strikes[from] ?? 0) + 1 }, last: { id: from, text: "⏭️ عدّاها", ok: false } } });
        return;
      }
      if (a.type !== "answer" || s.phase !== "play" || a.round !== s.round || !s.pub) return;
      const item = items.current?.[s.round];
      if (!item) return;
      const pub = s.pub;
      const now = Date.now();

      if (pub.kind === "emoji") {
        if (pub.solved[from] !== undefined) return;
        const text = String(a.value ?? "").slice(0, 60);
        if (!emojiRight(text, item.secret)) {
          sendFlash(from, `«${text}» لا، مو هي ❌`);
          return;
        }
        const solved = { ...pub.solved, [from]: Object.keys(pub.solved).length };
        const endsAt = bot ? null : Object.keys(pub.solved).length === 0 ? Math.min(s.endsAt ?? Infinity, now + 10000) : s.endsAt;
        const next = { ...s, endsAt, pub: { ...pub, solved }, done: [...s.done, from] };
        st.current = next;
        if (Object.keys(solved).length >= s.players.length) endRound();
        else if (bot && from === me.id) {
          // حليتها قبل دلّول: لو بيحلها خلال ١٠ ثواني ننتظره، وإلا تخلص الجولة
          const b = botTimer.current;
          if (b && b.at <= now + 10000) publish(next);
          else endRound();
        } else publish(next);
        return;
      }

      if (pub.kind === "uno") {
        const t = unoT.current;
        if (!t) return;
        const v = (a.value ?? {}) as { act?: string; card?: string; color?: UnoColor | null; call?: boolean; target?: string };
        const turnBefore = t.turnSeq;
        let ok = false;
        if (v.act === "play" && v.card) ok = t.play(from, v.card, v.color ?? null, !!v.call);
        else if (v.act === "draw") ok = t.draw(from);
        else if (v.act === "keep") ok = t.keep(from);
        else if (v.act === "call") ok = t.callOne(from);
        else if (v.act === "catch" && v.target) ok = t.catchOne(from, v.target);
        if (!ok) return;
        sfx.pop?.();
        const next = { ...s, pub: unoPub(t), endsAt: bot ? null : t.turnSeq !== turnBefore ? now + ROUND_MS.uno : s.endsAt };
        if (t.winner) {
          st.current = next;
          endRound();
          return;
        }
        publish(next);
        botTimer.current = null;
        scheduleBotUno(s.round);
        return;
      }

      if (pub.kind === "top10") {
        if (pub.turn !== from) return;
        const text = String(a.value ?? "").trim().slice(0, 40);
        if (!text) return;
        const i = top10Slot(text, item.secret);
        if (i >= 0 && pub.slots[i]) {
          // انقالت: ما تنحسب غلطة، ويجرّب ثاني
          publish({ ...s, pub: { ...pub, last: { id: from, text, ok: "dup" } } });
          if (bot && from === opp.id) scheduleBotTop10(s.round);
          return;
        }
        let next: DuelState;
        if (i >= 0) {
          const slots = [...pub.slots];
          const by = [...pub.by];
          slots[i] = item.secret.kind === "top10" ? item.secret.answers[i][0] : text;
          by[i] = from;
          next = { ...s, pub: { ...pub, slots, by, last: { id: from, text, ok: true } } };
        } else {
          next = { ...s, pub: { ...pub, strikes: { ...pub.strikes, [from]: (pub.strikes[from] ?? 0) + 1 }, last: { id: from, text, ok: false } } };
        }
        passTurn(next);
        return;
      }

      // الألعاب اللي بنفس الوقت: جواب واحد لكل لاعب
      if (answers.current[from] !== undefined) return;
      let value = a.value;
      if (pub.kind === "fastest") {
        const opt = Number((a.value as { opt?: number })?.opt);
        if (!(opt >= 0 && opt < pub.options.length)) return;
        value = { opt, ms: from === opp.id && bot ? (a.value as { ms: number }).ms : now - roundStart.current };
      }
      answers.current = { ...answers.current, [from]: value };
      const done = [...s.done, from];
      const next = { ...s, done };
      st.current = next;
      if (done.length >= s.players.length) endRound();
      else {
        publish(next);
        if (bot && from === me.id) {
          // جاوبت قبل دلّول: يجاوب بعد شوي (نفس جوابه وسرعته المحسوبة)، ولو ما عنده جواب تخلص الجولة
          const b = botTimer.current;
          if (b) b.at = Math.min(b.at, now + 1200);
          else endRound();
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [publish, finishVote, startVote, endRound, passTurn, sendFlash, bot, opp.id, me.id, scheduleBotUno],
  );
  useEffect(() => {
    onActionRef.current = onAction;
  }, [onAction]);

  // ── ساعة المدير ──
  useEffect(() => {
    if (!leader) return;
    const t = setInterval(() => {
      const s = st.current;
      if (!s || opponentLeftRef.current) return;
      const now = Date.now();
      const b = botTimer.current;
      if (b && now >= b.at) {
        botTimer.current = null;
        b.run();
      }
      if (s.endsAt === null || now < s.endsAt) {
        // إيموجي: بنص الوقت يطلع أول حرف
        if (s.phase === "play" && s.pub?.kind === "emoji" && !s.pub.hint && now - roundStart.current > ROUND_MS.emoji / 2) {
          const item = items.current?.[s.round];
          if (item?.secret.kind === "emoji") publish({ ...s, pub: { ...s.pub, hint: item.secret.answers[0].trim()[0] ?? null } });
        }
        return;
      }
      if (s.phase === "vote") finishVote();
      else if (s.phase === "intro") {
        if (items.current) startRound(0);
      } else if (s.phase === "play") {
        if (s.pub?.kind === "uno") {
          const t = unoT.current;
          if (t && !t.winner) {
            t.timeout();
            publish({ ...s, pub: unoPub(t), endsAt: now + ROUND_MS.uno });
            botTimer.current = null;
            scheduleBotUno(s.round);
          } else endRound();
        } else if (s.pub?.kind === "top10" && s.pub.turn) {
          // خلص وقت الدور: غلطة
          const pub = s.pub;
          const id = pub.turn!;
          passTurn({ ...s, pub: { ...pub, strikes: { ...pub.strikes, [id]: (pub.strikes[id] ?? 0) + 1 }, last: { id, text: "⏰ خلص الوقت", ok: false } } });
        } else endRound();
      } else if (s.phase === "reveal") {
        if (s.round + 1 < s.rounds) startRound(s.round + 1);
        else {
          publish({ ...s, phase: "over", endsAt: null, rematch: [] });
          sfx.correct();
        }
      }
    }, 200);
    return () => clearInterval(t);
  }, [leader, finishVote, startRound, endRound, passTurn, publish, scheduleBotUno]);

  useEffect(() => {
    opponentLeftRef.current = opponentLeft;
  }, [opponentLeft]);

  // ── القناة ──
  useEffect(() => {
    if (bot) {
      startVote(true);
      return;
    }
    const c = supabase().channel(matchChannel(matchId), { config: { presence: { key: me.id }, broadcast: { self: false } } });
    ch.current = c;
    let seen = false;
    let goneTimer: ReturnType<typeof setTimeout> | null = null;
    const noShow = setTimeout(() => !seen && setLost(true), 15_000);
    c.on("presence", { event: "sync" }, () => {
      const here = Object.keys(c.presenceState()).includes(opp.id);
      if (here) {
        if (goneTimer) clearTimeout(goneTimer);
        goneTimer = null;
        if (!seen) {
          seen = true;
          if (leader && !st.current) startVote(true);
        }
      } else if (seen && !goneTimer) {
        // نعطيه ٥ ثواني يرجع (تقطع النت مثلاً)
        goneTimer = setTimeout(() => setOpponentLeft(true), 5000);
      }
    })
      .on("broadcast", { event: "state" }, ({ payload }) => {
        if (leader) return;
        const s = payload as DuelState;
        if (st.current && s.seq <= st.current.seq && s.now <= st.current.now) return;
        offset.current = s.now - Date.now();
        st.current = s;
        setState(s);
      })
      .on("broadcast", { event: "act" }, ({ payload }) => {
        if (!leader) return;
        const p = payload as { from: string; a: DuelAction };
        if (p.from === opp.id) onActionRef.current(p.from, p.a);
      })
      .on("broadcast", { event: "hello" }, () => {
        if (leader && st.current) void c.send({ type: "broadcast", event: "state", payload: st.current });
      })
      .on("broadcast", { event: "react" }, ({ payload }) => {
        const p = payload as { from: string; e: string };
        if (p.from === opp.id) showReaction(p.from, String(p.e).slice(0, 4));
      })
      .on("broadcast", { event: "flash" }, ({ payload }) => {
        const p = payload as { to: string; text: string };
        if (p.to === me.id) setFlash({ text: p.text, n: Math.random() });
      })
      .subscribe(async (s) => {
        if (s === "SUBSCRIBED") {
          await c.track({ id: me.id });
          if (!leader) void c.send({ type: "broadcast", event: "hello", payload: {} });
        }
      });
    return () => {
      clearTimeout(noShow);
      if (goneTimer) clearTimeout(goneTimer);
      void c.untrack();
      void supabase().removeChannel(c);
      ch.current = null;
    };
    // مرة وحدة لكل مباراة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const act = useCallback(
    (a: DuelAction) => {
      if (leader) onActionRef.current(me.id, a);
      else void ch.current?.send({ type: "broadcast", event: "act", payload: { from: me.id, a } });
    },
    [leader, me.id],
  );

  const lastReact = useRef(0);
  const react = useCallback(
    (e: string) => {
      if (Date.now() - lastReact.current < 900) return;
      lastReact.current = Date.now();
      showReaction(me.id, e);
      void ch.current?.send({ type: "broadcast", event: "react", payload: { from: me.id, e } });
    },
    [me.id, showReaction],
  );

  if (lost)
    return (
      <div className="anim-in flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Dallool mood="sad" className="h-[200px] w-[170px]" />
        <p className="font-display text-3xl">ما قدرنا نوصل لخصمك 😕</p>
        <button type="button" onClick={onNewOpponent} className="h-14 w-full rounded-[20px] bg-shemagh font-display text-2xl text-white">
          🔎 دوّر خصم ثاني
        </button>
        <button type="button" onClick={onHome} className="opacity-70">
          رجوع
        </button>
      </div>
    );

  return (
    <DuelMatch
      api={{ state, me, opp, clock, act, react, reactions, flash, opponentLeft, lost }}
      onNewOpponent={onNewOpponent}
      onBot={onBot}
      onHome={onHome}
    />
  );
}
