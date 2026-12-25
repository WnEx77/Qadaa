"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { notifyError } from "@/components/Dialogs";
import { GAME_TITLES, TEAM_GAMES, ar } from "@/lib/room";
import { KINDS } from "@/lib/game-meta";
import { GAME_OPTIONS } from "@/lib/options";
import { admin } from "./AdminApp";

type Host = { name: string | null; email: string } | null;
type RosterP = { id: string; name: string; emoji?: string; team?: string; presenter?: boolean };
type Row = {
  id: number;
  kind: string;
  players: number;
  created_at: string;
  ended_at: string | null;
  outcome: string | null;
  room_code: string | null;
  roster: RosterP[] | null;
  events: number;
  lab: boolean;
  state_at: string | null;
  host: Host;
};
type Ev = { id: number; at: string; t: string | null; kind: string; player_id: string | null; player_name: string | null; data: Record<string, unknown> | null };
type Detail = Row & {
  options: Record<string, unknown> | null;
  teams: { id: string; name: string; emoji: string }[] | null;
  last_state: unknown;
  results: {
    headline?: string;
    teamScores?: Record<string, number>;
    players?: { name: string; emoji: string; team?: string; score?: number }[];
  } | null;
};

export const gameName = (k: string) => GAME_TITLES[k as keyof typeof GAME_TITLES] ?? `🎮 ${k}`;

const STATUS = {
  live: { label: "شغالة الحين", cls: "bg-cardamom text-white", dot: "🟢" },
  done: { label: "كمّلوها", cls: "bg-mint text-coffee", dot: "✅" },
  quit: { label: "طلعوا بالنص", cls: "bg-rose text-coffee", dot: "🚪" },
  closed: { label: "انسكرت الصفحة", cls: "bg-sand text-coffee", dot: "💤" },
} as const;
type Status = keyof typeof STATUS;
const statusOf = (r: Row, stale: string): Status =>
  r.outcome === "done" ? "done" : r.outcome === "quit" ? "quit" : r.created_at >= stale ? "live" : "closed";

const time = (iso: string) =>
  new Date(iso).toLocaleString("ar-SA-u-ca-gregory", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const clock = (iso: string) => new Date(iso).toLocaleTimeString("ar-SA", { hour: "numeric", minute: "2-digit", second: "2-digit" });
function span(from: string, to: string | null) {
  const s = Math.max(0, Math.round(((to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime()) / 1000));
  if (s < 60) return `${ar(s)} ث`;
  const m = Math.round(s / 60);
  return m < 60 ? `${ar(m)} د` : `${ar(Math.floor(m / 60))} س ${ar(m % 60)} د`;
}
/** وقت الحدث من بداية اللعبة: ٣:٠٥ */
function offset(start: string, at: string) {
  const s = Math.max(0, Math.round((new Date(at).getTime() - new Date(start).getTime()) / 1000));
  return `${ar(Math.floor(s / 60))}:${ar(s % 60).padStart(2, "٠")}`;
}

function Badge({ s }: { s: Status }) {
  const v = STATUS[s];
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[14px] font-medium ${v.cls}`}>{v.dot} {v.label}</span>;
}

/** سجل الألعاب: كل الألعاب السابقة والحالية */
export default function SessionsTab({ open, onOpen }: { open: number | null; onOpen: (id: number | null) => void }) {
  if (open) return <SessionView id={open} onBack={() => onOpen(null)} />;
  return <SessionList onOpen={onOpen} />;
}

function SessionList({ onOpen }: { onOpen: (id: number) => void }) {
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState<"" | Status>("");
  const [host, setHost] = useState("");
  const [hostInput, setHostInput] = useState("");
  const [lab, setLab] = useState(false);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ total: number; size: number; stale: string; sessions: Row[] } | null>(null);

  const load = useCallback(() => {
    admin<{ total: number; size: number; stale: string; sessions: Row[] }>("sessions-list", { kind, status, host, lab, page })
      .then(setData)
      .catch((e) => notifyError(e, "ما قدرنا نجيب السجل"));
  }, [kind, status, host, lab, page]);
  useEffect(() => {
    load();
    // الصفحة الأولى تتحدث لحالها عشان الألعاب الشغالة
    if (page !== 0) return;
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  const filter = (fn: () => void) => {
    fn();
    setPage(0);
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3 rounded-[20px] bg-white p-4">
        <label className="flex flex-col gap-1 text-[14px] font-medium">
          اللعبة
          <select value={kind} onChange={(e) => filter(() => setKind(e.target.value))} className="min-w-[180px] rounded-[12px] border border-coffee/15 bg-paper px-3 py-2 text-base">
            <option value="">كل الألعاب</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {gameName(k)}
              </option>
            ))}
          </select>
        </label>
        <form
          className="flex flex-col gap-1 text-[14px] font-medium"
          onSubmit={(e) => {
            e.preventDefault();
            filter(() => setHost(hostInput));
          }}
        >
          صاحب الشاشة
          <input
            value={hostInput}
            onChange={(e) => setHostInput(e.target.value)}
            onBlur={() => hostInput !== host && filter(() => setHost(hostInput))}
            placeholder="الاسم أو الإيميل ↵"
            className="min-w-[200px] rounded-[12px] border border-coffee/15 bg-paper px-3 py-2 text-base"
          />
        </form>
        <div className="flex flex-col gap-1 text-[14px] font-medium">
          الحالة
          <div className="flex flex-wrap gap-1.5">
            {(["", "live", "done", "quit", "closed"] as const).map((s) => (
              <button
                key={s || "all"}
                type="button"
                onClick={() => filter(() => setStatus(s))}
                className={`rounded-full px-3 py-1.5 text-[15px] transition ${status === s ? "bg-coffee text-paper" : "bg-paper hover:bg-sand"}`}
              >
                {s ? `${STATUS[s].dot} ${STATUS[s].label}` : "الكل"}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 pb-2 text-[15px]">
          <input type="checkbox" checked={lab} onChange={(e) => filter(() => setLab(e.target.checked))} className="size-4 accent-coffee" />
          🧪 مع ألعاب التجربة
        </label>
        <button type="button" onClick={load} className="ms-auto rounded-[12px] bg-sand px-4 py-2 font-medium">
          🔄 حدّث
        </button>
      </div>

      <div className="overflow-hidden rounded-[20px] bg-white">
        {!data ? (
          <p className="p-6">نجيب السجل…</p>
        ) : !data.sessions.length ? (
          <p className="p-6 text-lg">ما فيه ألعاب بهالفلتر.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-start">
              <thead className="bg-paper text-[14px]">
                <tr className="opacity-80">
                  <th className="p-3 text-start font-medium">#</th>
                  <th className="p-3 text-start font-medium">اللعبة</th>
                  <th className="p-3 text-start font-medium">صاحب الشاشة</th>
                  <th className="p-3 text-start font-medium">اللاعبين</th>
                  <th className="p-3 text-start font-medium">بدأت</th>
                  <th className="p-3 text-start font-medium">المدة</th>
                  <th className="p-3 text-start font-medium">الحالة</th>
                  <th className="p-3 text-start font-medium">أحداث</th>
                </tr>
              </thead>
              <tbody>
                {data.sessions.map((r) => {
                  const s = statusOf(r, data.stale);
                  return (
                    <tr key={r.id} onClick={() => onOpen(r.id)} className="cursor-pointer border-t border-coffee/10 transition hover:bg-paper">
                      <td className="p-3 text-[14px] opacity-60" dir="ltr">
                        {r.id}
                      </td>
                      <td className="p-3 font-medium">
                        {gameName(r.kind)}
                        {r.lab && <span className="ms-2 rounded-full bg-sand px-2 text-[12px]">تجربة</span>}
                      </td>
                      <td className="max-w-[200px] truncate p-3">{r.host?.name || r.host?.email || "—"}</td>
                      <td className="p-3">
                        <span className="me-1">{ar(r.players)}</span>
                        <span className="text-[15px] opacity-80">
                          {(r.roster ?? [])
                            .slice(0, 6)
                            .map((p) => p.emoji)
                            .join("")}
                        </span>
                      </td>
                      <td className="whitespace-nowrap p-3 text-[15px]">{time(r.created_at)}</td>
                      <td className="whitespace-nowrap p-3 text-[15px]">{span(r.created_at, r.ended_at ?? (s === "live" ? null : (r.state_at ?? r.created_at)))}</td>
                      <td className="p-3">
                        <Badge s={s} />
                      </td>
                      <td className="p-3 text-[15px]">{r.events ? ar(r.events) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > data.size && (
          <div className="flex items-center justify-between border-t border-coffee/10 p-3">
            <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-[12px] bg-sand px-4 py-2 disabled:opacity-40">
              → الأحدث
            </button>
            <span className="text-[15px]">
              صفحة {ar(page + 1)} من {ar(pages)} · {ar(data.total)} لعبة
            </span>
            <button type="button" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)} className="rounded-[12px] bg-sand px-4 py-2 disabled:opacity-40">
              الأقدم ←
            </button>
          </div>
        )}
      </div>
      <p className="text-[14px] opacity-70">
        إجابات اللاعبين والجولات تنحفظ من ٢٦ ديسمبر ٢٠٢٦. الألعاب الأقدم فيها بس نوع اللعبة وعدد اللاعبين وكيف خلصت.
      </p>
    </section>
  );
}

/** وصف حدث بكلام مفهوم */
const PHASE: Record<string, string> = { read: "قراءة السؤال", question: "الخيارات", reveal: "الجواب", countdown: "العد", choose: "الاختيار", pick: "الاختيار", vote: "التصويت" };
function describe(e: Ev, teamName: Record<string, string> = {}, names: Record<string, string> = {}): { icon: string; text: string; extra?: React.ReactNode } {
  const d = e.data ?? {};
  const s = (k: string) => (d[k] === undefined || d[k] === null ? "" : typeof d[k] === "string" ? (d[k] as string) : JSON.stringify(d[k]));
  if (e.kind === "join") return { icon: "📲", text: "دخل اللعبة" };
  if (e.kind === "leave") return { icon: "📴", text: "انقطع" };
  if (e.kind === "end") return { icon: "🏁", text: d.outcome === "done" ? "خلصت اللعبة ووصلوا للنتيجة" : "طلعوا من اللعبة قبل النهاية" };
  const score = (sc: unknown) =>
    sc && typeof sc === "object"
      ? Object.entries(sc as Record<string, number>)
          .map(([k, v]) => `${teamName[k] ?? names[k] ?? k} ${v > 0 && d.result ? "+" : ""}${ar(Number(v) || 0)}`)
          .join(" · ")
      : "";
  if (e.kind === "state" && d.result) {
    const pts = score(d.roundPoints);
    return { icon: "✅", text: `الجواب الصح: ${s("answer")}${pts ? ` — نقاط السؤال: ${pts}` : ""}` };
  }
  if (e.kind === "state") {
    const parts: string[] = [];
    const q = d.question as { question?: string; text?: string } | string | undefined;
    if (d.round !== undefined) parts.push(`الجولة ${typeof d.round === "number" ? ar(d.round) : s("round")}${typeof d.rounds === "number" ? ` من ${ar(d.rounds)}` : ""}`);
    else if (typeof d.index === "number" && d.total) parts.push(`سؤال ${ar(Number(d.index) + 1)} من ${ar(Number(d.total))}`);
    if (d.phase) parts.push(`المرحلة: ${PHASE[s("phase")] ?? s("phase")}`);
    if (q) parts.push(`السؤال: ${typeof q === "string" ? q : (q.question ?? q.text ?? JSON.stringify(q))}`);
    else if (d.prompt) parts.push(`السؤال: ${s("prompt")}`);
    if (d.word) parts.push(`الكلمة: ${s("word")}`);
    if (d.category) parts.push(`الفئة: ${s("category")}`);
    const sc = score(d.teamScores ?? d.scores);
    if (sc) parts.push(`النقاط: ${sc}`);
    return { icon: "📺", text: parts.join(" — ") || "تغيّرت حالة اللعبة" };
  }
  const t = s("type");
  const name = s("targetName");
  const map: Record<string, [string, string]> = {
    answer: ["🅰️", `جاوب: ${s("optionText") || `الخيار ${Number(d.option) + 1}`}`],
    judge: ["⚖️", d.winner === "none" ? "حكم: محد جابها" : `حكم للفريق: ${teamName[s("winner")] ?? s("winner")}`],
    reveal: ["👀", "كشف الجواب"],
    ready: ["✋", "جاهز"],
    vote: ["🗳️", `صوّت على ${name || s("target")}`],
    guess: ["💭", `خمّن: ${s("word")}`],
    "start-turn": ["▶️", "بدأ دوره"],
    taboo: ["🔤", d.result === "correct" ? "جابوها ✅" : d.result === "skip" ? "تخطّى" : "غلط ❌"],
    top10: ["🔟", `كتب: ${s("text")}`],
    "cn-clue": ["💡", `تلميح: ${s("word")} (${s("count")})`],
    "cn-pick": ["🃏", `اختار الخانة ${s("index")}`],
    "cn-pass": ["⏭️", "مرّر الدور"],
    buzz: ["🔔", "ضغط الجرس"],
    "mafia-night": ["🌙", `اختار ${name || s("target")}`],
    "draw-pick": ["✏️", `اختار كلمة رقم ${s("index")}`],
    "draw-guess": ["💭", `خمّن: ${s("text")}`],
    "whois-vote": ["🗳️", `صوّت على ${name || s("target")}`],
    "color-pick": ["🎨", "اختار لون"],
    "color-clue": ["💬", `وصف: ${s("text")}`],
    "geo-pick": ["📍", "حط نقطة على الخريطة"],
    "guess-pick": ["🔢", `خمّن: ${s("value")}`],
    verdict: ["⚖️", d.ok ? "حكم: صح ✅" : "حكم: غلط ❌"],
    "emoji-try": ["😀", `جرّب: ${s("text")}`],
    "letters-fill": ["📝", `عبّى: ${Array.isArray(d.answers) ? (d.answers as string[]).filter(Boolean).join("، ") : s("answers")}`],
    "letters-stop": ["✋", "قال وقّفوا"],
    "lies-write": ["🤥", `كتب: ${s("text")}`],
    "lies-vote": ["🗳️", `اختار: ${s("option")}`],
    "trap-pick": ["🪤", `اختار فئة: ${s("category")}`],
    "pw-clue": ["🔑", `لمّح: ${s("text")}`],
    "pw-guess": ["💭", `خمّن: ${s("text")}`],
    "wave-clue": ["🌊", `لمّح: ${s("text")}`],
    "wave-guess": ["🎯", `حط: ${s("value")}`],
    "funny-write": ["😂", `كتب: ${s("text")}`],
    "funny-vote": ["🗳️", `صوّت: ${s("option")}`],
    baloot: ["🂡", `لعب: ${s("move")}`],
  };
  const hit = map[t];
  const swatch =
    t === "color-pick" ? (
      <span className="inline-block size-5 rounded-full border border-coffee/20 align-middle" style={{ background: `hsl(${Number(d.h)} ${Number(d.s)}% ${Number(d.b) / 2}%)` }} />
    ) : undefined;
  if (hit) return { icon: hit[0], text: hit[1], extra: swatch };
  const rest = Object.entries(d)
    .filter(([k]) => k !== "type")
    .map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(" · ");
  return { icon: "•", text: `${t || e.kind}${rest ? ` — ${rest}` : ""}` };
}

/** تفاصيل لعبة وحدة: اللاعبين والنتيجة وكل اللي صار فيها بالترتيب */
function SessionView({ id, onBack }: { id: number; onBack: () => void }) {
  const [session, setSession] = useState<Detail | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  const [stale, setStale] = useState("");
  const [who, setWho] = useState("");
  const [only, setOnly] = useState<"" | "action" | "state" | "presence">("");
  const [raw, setRaw] = useState(false);

  const live = session ? statusOf(session, stale) === "live" : false;
  const lastId = events.length ? events[events.length - 1].id : 0;
  const load = useCallback(
    (after: number) =>
      admin<{ session: Detail; events: Ev[]; stale: string }>("session-detail", { id, after })
        .then((r) => {
          setSession(r.session);
          setStale(r.stale);
          setEvents((old) => (after ? [...old, ...r.events] : r.events));
        })
        .catch((e) => notifyError(e, "ما قدرنا نجيب اللعبة")),
    [id],
  );
  useEffect(() => {
    void load(0);
  }, [load]);
  // اللعبة الشغالة تتحدث كل ٤ ثواني
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => void load(lastId), 4000);
    return () => clearInterval(t);
  }, [live, lastId, load]);

  const roster = session?.roster ?? [];
  const teamName = useMemo(() => Object.fromEntries((session?.teams ?? []).map((t) => [t.id, `${t.emoji} ${t.name}`])), [session]);
  const names = useMemo(() => Object.fromEntries((session?.roster ?? []).map((p) => [p.id, `${p.emoji ?? ""} ${p.name}`.trim()])), [session]);
  // الفرق تبان بس في ألعاب الفرق
  const teamGame = !!session && (TEAM_GAMES[session.kind as keyof typeof TEAM_GAMES] !== undefined || session.options?.teams === 1);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of events) if (e.kind === "action" && e.player_id) c[e.player_id] = (c[e.player_id] ?? 0) + 1;
    return c;
  }, [events]);
  // صح ولا غلط: نقارن إجابات اللاعبين بالجواب الصح اللي يطلع بعدها
  const verdict = useMemo(() => {
    const out: Record<number, boolean> = {};
    let pending: Ev[] = [];
    for (const e of events) {
      if (e.kind === "action" && e.data?.optionText !== undefined) pending.push(e);
      else if (e.kind === "state" && e.data?.result) {
        for (const p of pending) out[p.id] = p.data!.optionText === e.data.answer;
        pending = [];
      }
    }
    return out;
  }, [events]);
  const shown = events.filter(
    (e) =>
      (!who || e.player_id === who) &&
      (!only || (only === "presence" ? e.kind === "join" || e.kind === "leave" : e.kind === only)),
  );

  if (!session) return <section className="rounded-[20px] bg-white p-6">نجيب اللعبة…</section>;
  const s = statusOf(session, stale);
  const defs = GAME_OPTIONS[session.kind] ?? [];
  const opts = Object.entries(session.options ?? {})
    .filter(([, v]) => v !== null && typeof v !== "object")
    .map(([k, v]) => {
      const def = defs.find((o) => o.key === k);
      return [def?.label ?? k, def?.choices.find((c) => c.value === v)?.label ?? String(v)] as const;
    });

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} className="rounded-[12px] bg-white px-4 py-2 font-medium hover:bg-sand">
          → رجوع للسجل
        </button>
        <h2 className="font-display text-3xl">{gameName(session.kind)}</h2>
        <Badge s={s} />
        {session.lab && <span className="rounded-full bg-sand px-2.5 py-0.5 text-[14px]">🧪 تجربة</span>}
        {live && <span className="text-[14px] opacity-70">يتحدث تلقائياً كل ٤ ثواني</span>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Info label="صاحب الشاشة" value={session.host?.name || session.host?.email || "—"} sub={session.host?.name ? session.host.email : undefined} />
        <Info label="بدأت" value={time(session.created_at)} sub={session.room_code ? `الغرفة ${session.room_code}` : undefined} />
        <Info label="المدة" value={span(session.created_at, session.ended_at ?? (live ? null : (session.state_at ?? session.created_at)))} sub={session.ended_at ? `خلصت ${time(session.ended_at)}` : live ? "للحين شغالة" : "ما نعرف متى انسكرت"} />
        <Info label="اللاعبين" value={ar(session.players)} sub={`${ar(session.events)} حدث مسجّل`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <aside className="flex flex-col gap-4">
          <div className="rounded-[20px] bg-white p-4">
            <h3 className="mb-3 text-lg font-bold">👥 اللاعبين</h3>
            {!roster.length ? (
              <p className="text-[15px] opacity-70">ما فيه أسماء محفوظة (لعبة قديمة أو من الشاشة بس).</p>
            ) : (
              <ul className="flex flex-col gap-1">
                <li>
                  <button type="button" onClick={() => setWho("")} className={`w-full rounded-[12px] px-3 py-2 text-start ${!who ? "bg-coffee text-paper" : "hover:bg-paper"}`}>
                    الكل
                  </button>
                </li>
                {roster.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setWho(who === p.id ? "" : p.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-start ${who === p.id ? "bg-coffee text-paper" : "hover:bg-paper"}`}
                    >
                      <span className="truncate">
                        {p.emoji} {p.name}
                        {p.presenter && <span className="ms-1 text-[13px] opacity-70">(المقدّم)</span>}
                      </span>
                      <span className="whitespace-nowrap text-[13px] opacity-70">
                        {teamGame && p.team && teamName[p.team] && !p.presenter ? `${teamName[p.team]} · ` : ""}
                        {ar(counts[p.id] ?? 0)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {session.results && (
            <div className="rounded-[20px] bg-white p-4">
              <h3 className="mb-2 text-lg font-bold">🏆 النتيجة</h3>
              {session.results.headline && <p className="mb-2 font-medium">{session.results.headline}</p>}
              {teamGame && session.results.teamScores && session.teams && (
                <div className="mb-2 flex gap-2">
                  {session.teams.map((t) => (
                    <div key={t.id} className="flex-1 rounded-[12px] bg-paper p-2 text-center">
                      <div className="text-[14px]">
                        {t.emoji} {t.name}
                      </div>
                      <div className="font-display text-2xl">{ar(session.results!.teamScores![t.id] ?? 0)}</div>
                    </div>
                  ))}
                </div>
              )}
              <ul className="flex flex-col gap-1 text-[15px]">
                {(session.results.players ?? [])
                  .slice()
                  .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
                  .map((p, i) => (
                    <li key={i} className="flex justify-between">
                      <span>
                        {p.emoji} {p.name}
                      </span>
                      {p.score !== undefined && <span className="font-bold">{ar(p.score)}</span>}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {opts.length > 0 && (
            <div className="rounded-[20px] bg-white p-4">
              <h3 className="mb-2 text-lg font-bold">⚙️ الإعدادات</h3>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[14px]">
                {opts.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="opacity-70">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="rounded-[20px] bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold">🧾 اللي صار باللعبة</h3>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["", "الكل"],
                    ["action", "حركات اللاعبين"],
                    ["state", "الجولات والأسئلة"],
                    ["presence", "دخول وانقطاع"],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k || "all"} type="button" onClick={() => setOnly(k)} className={`rounded-full px-3 py-1 text-[14px] ${only === k ? "bg-coffee text-paper" : "bg-paper hover:bg-sand"}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {!events.length ? (
              <p className="text-[15px] opacity-70">ما فيه أحداث مسجّلة لهاللعبة. التسجيل بدأ ٢٦ ديسمبر ٢٠٢٦.</p>
            ) : (
              <ol className="flex max-h-[70vh] flex-col overflow-y-auto">
                {shown.map((e) => {
                  const d = describe(e, teamName, names);
                  return (
                    <li key={e.id} className={`grid grid-cols-[56px_28px_1fr] items-start gap-2 border-t border-coffee/5 py-2 ${e.kind === "state" ? "bg-paper/60" : ""}`}>
                      <span className="pt-0.5 text-[13px] opacity-60" title={clock(e.t ?? e.at)} dir="ltr">
                        {offset(session.created_at, e.t ?? e.at)}
                      </span>
                      <span className="text-lg leading-6">{d.icon}</span>
                      <span className="min-w-0 break-words text-[15px]">
                        {e.player_name && <b className="me-1.5">{e.player_name}</b>}
                        {d.text} {d.extra}
                        {verdict[e.id] !== undefined && <span className="ms-1">{verdict[e.id] ? "✅" : "❌"}</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {session.last_state != null && (
            <div className="rounded-[20px] bg-white p-4">
              <button type="button" onClick={() => setRaw(!raw)} className="flex w-full items-center justify-between text-lg font-bold">
                <span>📺 آخر شي كان على الشاشة</span>
                <span className="text-[14px] font-normal opacity-70">
                  {session.state_at ? `${clock(session.state_at)} · ` : ""}
                  {raw ? "خبّه" : "اعرضه"}
                </span>
              </button>
              {raw && (
                <pre className="mt-3 max-h-[50vh] overflow-auto rounded-[12px] bg-coffee p-3 text-[12px] text-paper" dir="ltr">
                  {JSON.stringify(session.last_state, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Info({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[20px] bg-white px-4 py-3">
      <div className="text-[14px] opacity-70">{label}</div>
      <div className="truncate text-xl font-bold">{value}</div>
      {sub && <div className="truncate text-[13px] opacity-70">{sub}</div>}
    </div>
  );
}
