import { accountFrom, adminDb, handler, isVerified } from "@/lib/server";

const KINDS = ["fastest", "board", "outsider", "taboo", "top10", "codenames", "hive", "mafia", "draw", "whois", "proverb"];

/** يسجّل إن لعبة بدأت: للإحصائيات في لوحة الإدارة */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (!(await isVerified(a))) return { ok: false };
  const body = (await req.json().catch(() => ({}))) as { kind?: string; players?: number; options?: unknown };
  if (!body.kind || !KINDS.includes(body.kind)) return { ok: false };
  const players = Math.max(0, Math.min(100, Math.round(Number(body.players) || 0)));
  const options = body.options && typeof body.options === "object" ? body.options : null;
  const { error } = await adminDb().from("game_sessions").insert({ host_uid: a.uid, kind: body.kind, players, options });
  if (error) console.error("game_sessions", error.message);
  return { ok: !error };
});
