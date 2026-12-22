import { accountFrom, adminDb, handler } from "@/lib/server";
import { canPlay } from "@/lib/pay";

const KINDS = ["fastest", "board", "outsider", "taboo", "top10", "codenames", "hive", "mafia", "draw", "whois", "proverb", "color", "geo", "guess", "emoji", "letters", "lies", "wave", "funny"];

/** يسجّل إن لعبة بدأت: للإحصائيات في لوحة الإدارة */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (!a.verified) return { ok: false };
  const body = (await req.json().catch(() => ({}))) as { kind?: string; players?: number; options?: unknown };
  if (!body.kind || !KINDS.includes(body.kind)) return { ok: false };
  const players = Math.max(0, Math.min(100, Math.round(Number(body.players) || 0)));
  const options = body.options && typeof body.options === "object" ? body.options : null;
  // أول مرة لهاللعبة بدون تذكرة: نسجّلها كمجانية
  const access = await canPlay(a, body.kind).catch(() => null);
  if (access?.why === "free")
    await adminDb().from("free_plays").upsert({ uid: a.uid, kind: body.kind }, { onConflict: "uid,kind", ignoreDuplicates: true });
  const { error } = await adminDb().from("game_sessions").insert({ host_uid: a.uid, kind: body.kind, players, options });
  if (error) console.error("game_sessions", error.message);
  return { ok: !error };
});
