import { accountFrom, adminDb, handler } from "@/lib/server";
import { canPlay } from "@/lib/pay";
import { KINDS } from "@/lib/game-meta";


/** يسجّل إن لعبة بدأت: للإحصائيات في لوحة الإدارة */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (!a.verified) return { ok: false };
  const body = (await req.json().catch(() => ({}))) as { kind?: string; players?: number; options?: unknown; end?: number; outcome?: string };
  // نهاية لعبة: كمّلوها للنتيجة أو طلعوا بالنص
  if (body.end !== undefined) {
    const id = Math.round(Number(body.end));
    const outcome = body.outcome === "done" ? "done" : "quit";
    if (!Number.isFinite(id) || id <= 0) return { ok: false };
    const { error } = await adminDb()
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
  // أول مرة لهاللعبة بدون تذكرة: نسجّلها كمجانية
  const access = await canPlay(a, body.kind).catch(() => null);
  if (access?.why === "free")
    await adminDb().from("free_plays").upsert({ uid: a.uid, kind: body.kind }, { onConflict: "uid,kind", ignoreDuplicates: true });
  const { data, error } = await adminDb().from("game_sessions").insert({ host_uid: a.uid, kind: body.kind, players, options }).select("id").single();
  if (error) console.error("game_sessions", error.message);
  return { ok: !error, id: (data?.id as number | undefined) ?? null };
});
