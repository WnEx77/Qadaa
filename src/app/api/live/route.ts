import { accountFrom, adminDb, handler } from "@/lib/server";
import { KINDS } from "@/lib/game-meta";

const STATUSES = ["lobby", "picking", "teams", "playing", "results"];

/** الشاشة تبلّغ إن غرفتها مفتوحة (كل دقيقة تقريباً)، أو إنها تسكّرت: للوحة الإدارة «الغرف الشغالة» */
export const POST = handler(async (req) => {
  const a = await accountFrom(req);
  if (!a.verified) return { ok: false };
  const body = (await req.json().catch(() => ({}))) as { code?: string; status?: string; kind?: string | null; players?: number; gone?: boolean };
  const code = String(body.code ?? "");
  if (!/^\d{4,6}$/.test(code)) return { ok: false };
  const db = adminDb();
  if (body.gone) {
    await db.from("live_rooms").delete().eq("code", code).eq("host_uid", a.uid);
    return { ok: true };
  }
  const status = STATUSES.includes(String(body.status)) ? String(body.status) : "lobby";
  const kind = body.kind && KINDS.includes(body.kind) ? body.kind : null;
  const players = Math.max(0, Math.min(100, Math.round(Number(body.players) || 0)));
  // نفس الرمز عند شاشة ثانية؟ ما نكتب فوقها
  const { data: old } = await db.from("live_rooms").select("host_uid").eq("code", code).maybeSingle();
  if (old && old.host_uid !== a.uid) {
    const { data: stale } = await db.from("live_rooms").select("updated_at").eq("code", code).maybeSingle();
    if (stale && Date.now() - new Date(stale.updated_at as string).getTime() < 10 * 60e3) return { ok: false };
  }
  const { error } = await db
    .from("live_rooms")
    .upsert({ code, host_uid: a.uid, status, kind, players, updated_at: new Date().toISOString() }, { onConflict: "code" });
  return { ok: !error };
});
