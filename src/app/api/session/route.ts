import { accountFrom, adminDb, handler } from "@/lib/server";
import { canPlay } from "@/lib/pay";
import { KINDS } from "@/lib/game-meta";

const EVENT_KINDS = new Set(["start", "action", "state", "join", "leave", "end"]);
const json = (v: unknown, max: number) => {
  if (v === undefined || v === null) return null;
  const s = JSON.stringify(v);
  return s && s.length <= max ? v : null;
};
const text = (v: unknown, max: number) => (typeof v === "string" && v ? v.slice(0, max) : null);

type Body = {
  kind?: string;
  players?: number;
  options?: unknown;
  end?: number;
  outcome?: string;
  code?: string;
  roster?: unknown;
  teams?: unknown;
  lab?: boolean;
  log?: number;
  events?: unknown[];
  state?: unknown;
  results?: unknown;
};

/** يسجّل الألعاب للوحة الإدارة: بدايتها، وأحداثها، وكيف خلصت */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (!a.verified) return { ok: false };
  const body = (await req.json().catch(() => ({}))) as Body;
  const db = adminDb();

  // أحداث وسط اللعبة: إجابات اللاعبين وتغيّر الجولات وآخر حالة
  if (body.log !== undefined) {
    const id = Math.round(Number(body.log));
    if (!Number.isFinite(id) || id <= 0) return { ok: false };
    const { data: s } = await db.from("game_sessions").select("host_uid, events").eq("id", id).single();
    if (!s || s.host_uid !== a.uid) return { ok: false };
    const rows = (Array.isArray(body.events) ? body.events : [])
      .slice(0, 200)
      .map((e) => e as Record<string, unknown>)
      .filter((e) => e && EVENT_KINDS.has(String(e.kind)))
      .map((e) => ({
        session_id: id,
        kind: String(e.kind),
        t: typeof e.t === "string" && !Number.isNaN(Date.parse(e.t)) ? e.t : null,
        player_id: text(e.player_id, 80),
        player_name: text(e.player_name, 80),
        data: json(e.data, 4000),
      }));
    if (rows.length) {
      const { error } = await db.from("session_events").insert(rows);
      if (error) console.error("session_events", error.message);
    }
    const patch: Record<string, unknown> = { events: ((s.events as number) ?? 0) + rows.length };
    if (body.state !== undefined) {
      patch.last_state = json(body.state, 40_000);
      patch.state_at = new Date().toISOString();
    }
    const results = json(body.results, 40_000);
    if (results) patch.results = results;
    await db.from("game_sessions").update(patch).eq("id", id);
    return { ok: true };
  }

  // نهاية لعبة: كمّلوها للنتيجة أو طلعوا بالنص
  if (body.end !== undefined) {
    const id = Math.round(Number(body.end));
    const outcome = body.outcome === "done" ? "done" : "quit";
    if (!Number.isFinite(id) || id <= 0) return { ok: false };
    const { error } = await db
      .from("game_sessions")
      .update({ ended_at: new Date().toISOString(), outcome })
      .eq("id", id)
      .eq("host_uid", a.uid)
      .is("ended_at", null);
    return { ok: !error };
  }

  if (!body.kind || !KINDS.includes(body.kind)) return { ok: false };
  const players = Math.max(0, Math.min(100, Math.round(Number(body.players) || 0)));
  const options = body.options && typeof body.options === "object" ? body.options : null;
  // لوحة التجربة: للإدارة بس، وتنحفظ معلّمة عشان ما تدخل الإحصائيات
  const lab = body.lab === true && a.admin;
  // أول مرة لهاللعبة بدون تذكرة: نسجّلها كمجانية
  if (!lab) {
    const access = await canPlay(a, body.kind).catch(() => null);
    if (access?.why === "free")
      await db.from("free_plays").upsert({ uid: a.uid, kind: body.kind }, { onConflict: "uid,kind", ignoreDuplicates: true });
  }
  const { data, error } = await db
    .from("game_sessions")
    .insert({
      host_uid: a.uid,
      kind: body.kind,
      players,
      options,
      lab,
      room_code: text(body.code, 8),
      roster: json(body.roster, 8000),
      teams: json(body.teams, 2000),
    })
    .select("id")
    .single();
  if (error) console.error("game_sessions", error.message);
  return { ok: !error, id: (data?.id as number | undefined) ?? null };
});
