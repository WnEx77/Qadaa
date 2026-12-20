import type { SupabaseClient } from "@supabase/supabase-js";
import { HttpError, adminDb, adminFrom, handler } from "@/lib/server";
import { type NewQuestion, validateQuestion } from "@/lib/qvalidate";

type Body = Record<string, unknown> & { action?: string };

/** يجيب كل الصفوف حتى لو فوق الألف (Supabase يرجّع ألف بالمرة) */
async function all<T>(db: SupabaseClient, table: string, columns: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).range(from, from + 999);
    if (error) throw new HttpError(500, `${table}: ${error.message}`);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

const day = 864e5;
const since = (days: number) => new Date(Date.now() - days * day).toISOString();
const uuid = (v: unknown) => {
  const s = String(v ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(s)) throw new HttpError(400, "رقم غلط");
  return s;
};

async function categoryIds(db: SupabaseClient) {
  const { data, error } = await db.from("categories").select("id");
  if (error) throw new HttpError(500, error.message);
  return (data ?? []).map((c) => c.id as string);
}

async function stats(db: SupabaseClient) {
  const [cats, qs, hosts, sessions, feedback] = await Promise.all([
    db.from("categories").select("id, name, emoji, sort, active").order("sort"),
    all<{ category: string; difficulty: number; active: boolean }>(db, "questions", "category, difficulty, active"),
    all<{ uid: string; email: string; name: string | null; photo: string | null; first_seen: string; last_seen: string; visits: number }>(
      db,
      "hosts",
      "uid, email, name, photo, first_seen, last_seen, visits",
    ).catch(() => null),
    all<{ kind: string; players: number; created_at: string; host_uid: string | null }>(
      db,
      "game_sessions",
      "kind, players, created_at, host_uid",
    ).catch(() => null),
    all<{ kind: string; status: string; page: string | null }>(db, "feedback", "kind, status, page").catch(() => null),
  ]);
  if (cats.error) throw new HttpError(500, cats.error.message);

  const byCat: Record<string, { 1: number; 2: number; 3: number; inactive: number }> = {};
  for (const q of qs) {
    const c = (byCat[q.category] ??= { 1: 0, 2: 0, 3: 0, inactive: 0 });
    if (q.active) c[q.difficulty as 1 | 2 | 3]++;
    else c.inactive++;
  }

  const week = since(7);
  const dailyGames: { date: string; games: number; players: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * day).toISOString().slice(0, 10);
    dailyGames.push({ date: d, games: 0, players: 0 });
  }
  const byKind: Record<string, number> = {};
  for (const s of sessions ?? []) {
    byKind[s.kind] = (byKind[s.kind] ?? 0) + 1;
    const row = dailyGames.find((d) => d.date === s.created_at.slice(0, 10));
    if (row) {
      row.games++;
      row.players += s.players;
    }
  }
  const gamesPerHost: Record<string, number> = {};
  for (const s of sessions ?? []) if (s.host_uid) gamesPerHost[s.host_uid] = (gamesPerHost[s.host_uid] ?? 0) + 1;

  return {
    categories: cats.data,
    questions: { total: qs.length, active: qs.filter((q) => q.active).length, byCat },
    hosts: hosts
      ? {
          total: hosts.length,
          new7: hosts.filter((h) => h.first_seen >= week).length,
          active7: hosts.filter((h) => h.last_seen >= week).length,
          list: hosts
            .sort((a, b) => b.last_seen.localeCompare(a.last_seen))
            .slice(0, 200)
            .map((h) => ({ ...h, games: gamesPerHost[h.uid] ?? 0 })),
        }
      : null,
    sessions: sessions
      ? {
          total: sessions.length,
          last7: sessions.filter((s) => s.created_at >= week).length,
          players: sessions.reduce((n, s) => n + s.players, 0),
          avgPlayers: sessions.length ? Math.round((sessions.reduce((n, s) => n + s.players, 0) / sessions.length) * 10) / 10 : 0,
          byKind,
          daily: dailyGames,
        }
      : null,
    feedback: feedback
      ? {
          total: feedback.length,
          fresh: feedback.filter((f) => f.status === "new").length,
          reports: feedback.filter((f) => f.kind === "report").length,
          suggestions: feedback.filter((f) => f.kind === "suggestion" && f.page !== "feedback").length,
          opinions: feedback.filter((f) => f.page === "feedback").length,
        }
      : null,
  };
}

export const POST = handler(async (req) => {
  await adminFrom(req);
  const db = adminDb();
  const body = (await req.json().catch(() => ({}))) as Body;

  switch (body.action) {
    case "stats":
      return stats(db);

    /* ——— الأسئلة ——— */
    case "q-search": {
      const page = Math.max(0, Number(body.page) || 0);
      let q = db
        .from("questions")
        .select("id, category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, active, created_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * 50, page * 50 + 49);
      const text = String(body.text ?? "").trim().slice(0, 80);
      if (text) q = q.or(`question.ilike.%${text.replace(/[%,()*]/g, " ")}%,answer.ilike.%${text.replace(/[%,()*]/g, " ")}%`);
      if (body.category) q = q.eq("category", String(body.category));
      if (body.difficulty) q = q.eq("difficulty", Number(body.difficulty));
      if (body.inactive) q = q.eq("active", false);
      const { data, error, count } = await q;
      if (error) throw new HttpError(500, error.message);
      return { rows: data, count };
    }
    case "q-add": {
      const v = validateQuestion((body.question ?? {}) as Record<string, unknown>, await categoryIds(db));
      if (!v.ok) throw new HttpError(400, v.error);
      const { error } = await db.from("questions").insert(v.q);
      if (error) throw new HttpError(400, error.code === "23505" ? "السؤال موجود من قبل بنفس الفئة" : error.message);
      return { ok: true };
    }
    case "q-import": {
      const rows = Array.isArray(body.rows) ? (body.rows as Record<string, unknown>[]).slice(0, 5000) : [];
      const ids = await categoryIds(db);
      const good: NewQuestion[] = [];
      const errors: { row: number; error: string }[] = [];
      const seen = new Set<string>();
      rows.forEach((r, i) => {
        const v = validateQuestion(r, ids);
        if (!v.ok) return errors.push({ row: Number(r.__row) || i + 2, error: v.error });
        const key = `${v.q.category}|${v.q.question}`;
        if (seen.has(key)) return errors.push({ row: Number(r.__row) || i + 2, error: "مكرر داخل الملف" });
        seen.add(key);
        good.push(v.q);
      });
      const update = body.mode === "update";
      let written = 0;
      for (let i = 0; i < good.length; i += 500) {
        const { data, error } = await db
          .from("questions")
          .upsert(good.slice(i, i + 500), { onConflict: "category,question", ignoreDuplicates: !update })
          .select("id");
        if (error) throw new HttpError(500, error.message);
        written += data?.length ?? 0;
      }
      return { valid: good.length, written, skipped: good.length - written, errors: errors.slice(0, 200), errorCount: errors.length };
    }
    case "q-update": {
      const id = uuid(body.id);
      const v = validateQuestion((body.question ?? {}) as Record<string, unknown>, await categoryIds(db));
      if (!v.ok) throw new HttpError(400, v.error);
      const { error } = await db.from("questions").update(v.q).eq("id", id);
      if (error) throw new HttpError(400, error.code === "23505" ? "فيه سؤال ثاني بنفس النص والفئة" : error.message);
      return { ok: true };
    }
    case "q-active": {
      const { error } = await db.from("questions").update({ active: Boolean(body.active) }).eq("id", uuid(body.id));
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }
    case "q-delete": {
      const { error } = await db.from("questions").delete().eq("id", uuid(body.id));
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }

    /* ——— الفئات ——— */
    case "cat-add": {
      const id = String(body.id ?? "").trim().toLowerCase();
      const name = String(body.name ?? "").trim().slice(0, 30);
      const emoji = String(body.emoji ?? "❓").trim().slice(0, 8) || "❓";
      if (!/^[a-z][a-z0-9_-]{1,29}$/.test(id)) throw new HttpError(400, "رمز الفئة بالإنجليزي الصغير بدون مسافات، مثل: movies");
      if (!name) throw new HttpError(400, "اكتب اسم الفئة");
      const { data: last } = await db.from("categories").select("sort").order("sort", { ascending: false }).limit(1);
      const { error } = await db.from("categories").insert({ id, name, emoji, sort: ((last?.[0]?.sort as number) ?? 0) + 1 });
      if (error) throw new HttpError(400, error.code === "23505" ? "الفئة موجودة من قبل" : error.message);
      return { ok: true };
    }
    case "cat-active": {
      const { error } = await db.from("categories").update({ active: Boolean(body.active) }).eq("id", String(body.id));
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }

    /* ——— الملاحظات ——— */
    case "fb-list": {
      let q = db.from("feedback").select("*").order("created_at", { ascending: false }).limit(200);
      if (body.status === "new" || body.status === "done") q = q.eq("status", body.status);
      const { data, error } = await q;
      if (error) throw new HttpError(500, error.message);
      return { rows: data };
    }
    case "fb-status": {
      const status = body.status === "done" ? "done" : "new";
      const { error } = await db.from("feedback").update({ status }).eq("id", uuid(body.id));
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }
    case "fb-delete": {
      const { error } = await db.from("feedback").delete().eq("id", uuid(body.id));
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }
  }
  throw new HttpError(400, "طلب غير معروف");
});
