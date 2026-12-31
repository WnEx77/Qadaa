import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import { BANNER_TAG, GAMES_TAG, badgeExpired } from "@/lib/hidden-games";
import { newCode, normalizeCode, setFlags, siteFlags } from "@/lib/codes";
import { OUTSIDER_CATEGORIES } from "@/lib/words";
import { inBounds, mapOf } from "@/lib/geo";
import { HttpError, adminDb, adminFrom, handler } from "@/lib/server";
import { type NewQuestion, validateQuestion } from "@/lib/qvalidate";
import { placeThumbs, searchPlaces } from "@/lib/places";
import { BULK, type BulkSet, cleanRow, toSheetRow, uniqueKey } from "@/lib/bulk";
import { adminEmails, sendReport, weeklyReport } from "@/lib/weekly-report";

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
/** تتبّع نهاية الألعاب (كمّلوها ولا طلعوا) بدأ من هنا، والأقدم ما نعرف كيف خلصت */
const TRACK_FROM = "2026-12-23T08:30:00.000Z";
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
    all<{ uid: string; email: string; name: string | null; photo: string | null; phone?: string | null; first_seen: string; last_seen: string; visits: number }>(
      db,
      "hosts",
      "*",
    ).catch(() => null),
    all<{ kind: string; players: number; created_at: string; host_uid: string | null; lab: boolean }>(
      db,
      "game_sessions",
      "kind, players, created_at, host_uid, lab",
    )
      .then((r) => r.filter((x) => !x.lab))
      .catch(() => null),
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

    // التقرير الأسبوعي: معاينة، أو إرسال الحين لإيميلات الإدارة
    case "weekly-report": {
      const r = await weeklyReport(db);
      if (body.send === true) {
        try {
          const sent = await sendReport(r);
          return { sent: true, to: sent.to };
        } catch (e) {
          throw new HttpError(400, e instanceof Error ? e.message : "ما انرسل");
        }
      }
      return { html: r.html, subject: r.subject, to: adminEmails().length, ready: !!process.env.RESEND_API_KEY && !!process.env.CRON_SECRET };
    }

    /* ——— الأسئلة ——— */
    case "q-search": {
      const page = Math.max(0, Number(body.page) || 0);
      let q = db
        .from("questions")
        .select("id, category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source, active, created_at", { count: "exact" })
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
      // صفوف فيها رقم السؤال (من ملف التصدير) = تعديل لنفس السؤال
      const edits: (NewQuestion & { id: string; active?: boolean })[] = [];
      const activeOf = (v: unknown) => {
        const t = String(v ?? "").trim().toLowerCase();
        if (["1", "true", "نعم", "yes", "مفعل", "مفعّل"].includes(t)) return true;
        if (["0", "false", "لا", "no", "موقوف"].includes(t)) return false;
        return undefined;
      };
      rows.forEach((r, i) => {
        const v = validateQuestion(r, ids);
        if (!v.ok) return errors.push({ row: Number(r.__row) || i + 2, error: v.error });
        const key = `${v.q.category}|${v.q.question}`;
        if (seen.has(key)) return errors.push({ row: Number(r.__row) || i + 2, error: "مكرر داخل الملف" });
        seen.add(key);
        const id = String(r.id ?? "").trim();
        if (/^[0-9a-f-]{36}$/i.test(id)) {
          const active = activeOf(r.active);
          edits.push({ ...v.q, id, ...(active === undefined ? {} : { active }) });
        } else good.push(v.q);
      });
      let updated = 0;
      // نعدّل بس اللي تغيّر فعلاً عن الموجود
      const current = edits.length
        ? new Map(
            (await all<Record<string, unknown>>(db, "questions", "id, category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source, active")).map(
              (q) => [String(q.id), q],
            ),
          )
        : new Map<string, Record<string, unknown>>();
      const changed = edits.filter((e) => {
        const q = current.get(e.id);
        if (!q) return false;
        return (Object.keys(e) as (keyof typeof e)[]).some((k) => k !== "id" && String(e[k] ?? "") !== String(q[k] ?? ""));
      });
      const unchanged = edits.length - changed.length;
      for (const e of changed) {
        const { id, ...fields } = e;
        const { data, error } = await db.from("questions").update(fields).eq("id", id).select("id");
        if (error) errors.push({ row: 0, error: error.code === "23505" ? `«${fields.question.slice(0, 40)}» موجود بنفس الفئة` : error.message });
        else updated += data?.length ?? 0;
      }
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
      return {
        valid: good.length + edits.length,
        written,
        updated,
        unchanged,
        skipped: good.length - written,
        errors: errors.slice(0, 200),
        errorCount: errors.length,
      };
    }
    /* ——— أماكن من قوقل (لفئة «معالم الرياض») ——— */
    case "places-search": {
      const q = String(body.q ?? "").trim().slice(0, 120);
      if (q.length < 2) throw new HttpError(400, "اكتب وش تدوّر");
      const places = await searchPlaces(q);
      const { data } = await db.from("questions").select("image_url").like("image_url", "gplace:%");
      const used = new Set((data ?? []).map((r) => String(r.image_url).replace(/^gplace:|#\d+$/g, "")));
      const nums = (await db.from("questions").select("question").eq("category", "riyadh-landmarks")).data ?? [];
      const toLatin = (t: string) => t.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
      const next = Math.max(0, ...nums.map((r) => Number(toLatin(String(r.question)).match(/رقم (\d+)/)?.[1] ?? 0))) + 1;
      return { places: places.map((p) => ({ ...p, used: used.has(p.id) })), next };
    }
    case "place-photos": {
      const id = String(body.id ?? "");
      if (!/^[A-Za-z0-9_-]{10,300}$/.test(id)) throw new HttpError(400, "رقم مكان غلط");
      return { photos: await placeThumbs(id) };
    }
    case "q-update": {
      const id = uuid(body.id);
      const v = validateQuestion((body.question ?? {}) as Record<string, unknown>, await categoryIds(db));
      if (!v.ok) throw new HttpError(400, v.error);
      const { error } = await db.from("questions").update(v.q).eq("id", id);
      if (error) throw new HttpError(400, error.code === "23505" ? "فيه سؤال ثاني بنفس النص والفئة" : error.message);
      return { ok: true };
    }
    case "img-upload": {
      const type = String(body.type ?? "");
      const ext = ({ "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" } as Record<string, string>)[type];
      if (!ext) throw new HttpError(400, "الصورة لازم تكون webp أو jpg أو png");
      const bytes = Buffer.from(String(body.data ?? ""), "base64");
      if (!bytes.length) throw new HttpError(400, "الصورة فاضية");
      if (bytes.length > 3 * 1024 * 1024) throw new HttpError(400, "الصورة أكبر من ٣ ميقا");
      const path = `${body.folder === "geo" ? "g" : "q"}/${crypto.randomUUID()}.${ext}`;
      const store = db.storage.from("question-images");
      const { error } = await store.upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: false });
      if (error) throw new HttpError(500, error.message);
      return { url: store.getPublicUrl(path).data.publicUrl };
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

    /* ——— أكثر الأسئلة المُبلّغ عنها ——— */
    case "reports": {
      const reports = await all<{ id: string; question_id: string | null; question_text: string | null; message: string; status: string; created_at: string }>(
        db,
        "feedback",
        "id, question_id, question_text, message, status, created_at, kind",
      ).then((r) => r.filter((x) => (x as unknown as { kind: string }).kind === "report"));
      const groups = new Map<string, { key: string; questionId: string | null; text: string; total: number; fresh: number; last: string; messages: string[] }>();
      for (const r of reports) {
        const key = r.question_id ?? `t:${r.question_text ?? ""}`;
        const g = groups.get(key) ?? { key, questionId: r.question_id, text: r.question_text ?? "", total: 0, fresh: 0, last: r.created_at, messages: [] };
        g.total++;
        if (r.status === "new") g.fresh++;
        if (r.created_at > g.last) g.last = r.created_at;
        if (r.status === "new" && g.messages.length < 5) g.messages.push(r.message);
        groups.set(key, g);
      }
      const list = [...groups.values()].sort((a, b) => b.fresh - a.fresh || b.total - a.total || b.last.localeCompare(a.last)).slice(0, 100);
      const ids = list.map((g) => g.questionId).filter((x): x is string => !!x);
      const { data: qs, error } = ids.length
        ? await db.from("questions").select("id, category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source, active").in("id", ids)
        : { data: [], error: null };
      if (error) throw new HttpError(500, error.message);
      return { rows: list.map((g) => ({ ...g, question: qs?.find((q) => q.id === g.questionId) ?? null })) };
    }
    case "reports-done": {
      const id = uuid(body.questionId);
      const { error } = await db.from("feedback").update({ status: "done" }).eq("kind", "report").eq("question_id", id);
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }

    /* ——— الأسئلة اللي محد يجاوبها صح ——— */
    case "hard": {
      const min = Math.max(1, Math.min(50, Number(body.min) || 5));
      const stats = await all<{ question_id: string; answers: number; correct: number }>(db, "question_stats", "question_id, answers, correct").catch(
        () => null,
      );
      if (!stats) return { missing: true, rows: [] };
      const list = stats
        .filter((s) => s.answers >= min)
        .map((s) => ({ ...s, rate: s.correct / s.answers }))
        .sort((a, b) => a.rate - b.rate || b.answers - a.answers)
        .slice(0, 100);
      const ids = list.map((s) => s.question_id);
      const { data: qs, error } = ids.length
        ? await db.from("questions").select("id, category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source, active").in("id", ids)
        : { data: [], error: null };
      if (error) throw new HttpError(500, error.message);
      return {
        tracked: stats.length,
        totalAnswers: stats.reduce((n, s) => n + s.answers, 0),
        rows: list.map((s) => ({ ...s, question: qs?.find((q) => q.id === s.question_id) ?? null })).filter((r) => r.question),
      };
    }

    /* ——— تصدير ——— */
    case "q-export": {
      const rows = await all<Record<string, unknown>>(
        db,
        "questions",
        "id, category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source, active, created_at",
      );
      const stats = await all<{ question_id: string; answers: number; correct: number }>(db, "question_stats", "question_id, answers, correct").catch(
        () => [],
      );
      const byId = new Map(stats.map((s) => [s.question_id, s]));
      const cat = body.category ? String(body.category) : null;
      return {
        rows: rows
          .filter((r) => !cat || r.category === cat)
          .sort((a, b) => String(a.category).localeCompare(String(b.category)) || Number(a.difficulty) - Number(b.difficulty))
          .map((r) => ({ ...r, answers: byId.get(String(r.id))?.answers ?? 0, correct: byId.get(String(r.id))?.correct ?? 0 })),
      };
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
    // خمّنها: أسئلة جوابها رقم
    case "guess-list": {
      const { data, error } = await db
        .from("guess_questions")
        .select("id, mode, category, question, note, unit, answer, explanation, source_url, as_of, difficulty, active, updated_at")
        .order("mode")
        .order("created_at", { ascending: false });
      if (error) throw new HttpError(500, error.message);
      return { rows: data ?? [] };
    }
    case "guess-save": {
      const r = (body.row ?? {}) as Record<string, unknown>;
      const str = (k: string, max: number) => String(r[k] ?? "").trim().slice(0, max);
      const row = {
        mode: str("mode", 10),
        category: str("category", 40),
        question: str("question", 300),
        note: str("note", 200) || null,
        unit: str("unit", 30),
        answer: Number(r.answer),
        explanation: str("explanation", 400) || null,
        source_url: str("source_url", 500),
        as_of: r.as_of ? Math.round(Number(r.as_of)) : null,
        difficulty: Math.min(3, Math.max(1, Math.round(Number(r.difficulty) || 2))),
        active: r.active !== false,
        updated_at: new Date().toISOString(),
      };
      if (!["saudi", "gulf", "world"].includes(row.mode)) throw new HttpError(400, "الوضع غلط");
      if (!row.question || !row.unit || !row.category) throw new HttpError(400, "السؤال والوحدة والفئة لازم");
      if (!(row.answer > 0)) throw new HttpError(400, "الجواب لازم رقم أكبر من صفر");
      if (!/^https?:\/\//.test(row.source_url)) throw new HttpError(400, "المصدر لازم رابط");
      const id = typeof r.id === "string" && r.id ? r.id : null;
      const { error } = id
        ? await db.from("guess_questions").update(row).eq("id", id)
        : await db.from("guess_questions").insert(row);
      if (error) throw new HttpError(500, error.message.includes("duplicate") ? "السؤال موجود من قبل" : error.message);
      return { ok: true };
    }
    case "guess-delete": {
      const id = String(body.id ?? "");
      if (!id) throw new HttpError(400, "ناقص");
      const { error } = await db.from("guess_questions").delete().eq("id", id);
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }
    // تصدير ورفع بالجملة (إكسل): خمّنها، الكلمات، صور وين الصورة
    case "bulk-export": {
      const set = String(body.set) as BulkSet;
      const cfg = BULK[set];
      if (!cfg) throw new HttpError(400, "النوع غلط");
      const cols = set === "taboo" ? "id, word, taboo, active" : cfg.columns.join(", ");
      const rows = await all<Record<string, unknown>>(db, cfg.table, cols);
      return { rows: rows.map((r) => toSheetRow(set, r)) };
    }
    case "bulk-import": {
      const set = String(body.set) as BulkSet;
      const cfg = BULK[set];
      if (!cfg) throw new HttpError(400, "النوع غلط");
      const input = Array.isArray(body.rows) ? (body.rows as Record<string, unknown>[]).slice(0, 3000) : [];
      const errors: { row: number; error: string }[] = [];
      const fresh: Record<string, unknown>[] = [];
      const edits: (Record<string, unknown> & { id: string })[] = [];
      const seen = new Set<string>();
      input.forEach((r, i) => {
        const line = Number(r.__row) || i + 2;
        const c = cleanRow(set, r);
        if (!c.ok) return errors.push({ row: line, error: c.error });
        const key = uniqueKey(set, c.row);
        if (seen.has(key)) return errors.push({ row: line, error: "مكرر داخل نفس الملف" });
        seen.add(key);
        if (c.id) edits.push({ ...c.row, id: c.id });
        else fresh.push(c.row);
      });
      // الجديد: ينضاف، واللي موجود من قبل (نفس السؤال أو الكلمة أو الصورة) ينترك
      let added = 0;
      for (let i = 0; i < fresh.length; i += 500) {
        const { data, error } = await db
          .from(cfg.table)
          .upsert(fresh.slice(i, i + 500), { onConflict: cfg.unique, ignoreDuplicates: true })
          .select("id");
        if (error) throw new HttpError(500, error.message);
        added += data?.length ?? 0;
      }
      // اللي له رقم: يتعدّل، بس لو الرقم موجود فعلاً
      let updated = 0;
      let unchanged = 0;
      const ids = edits.map((e) => e.id);
      const known = new Map<string, Record<string, unknown>>();
      for (let i = 0; i < ids.length; i += 300) {
        const { data } = await db.from(cfg.table).select("*").in("id", ids.slice(i, i + 300));
        for (const d of data ?? []) known.set(d.id as string, d);
      }
      for (const e of edits) {
        const old = known.get(e.id);
        if (!old) {
          errors.push({ row: 0, error: `الرقم ${e.id.slice(0, 8)}… مو موجود (امسح عمود id لو تبيه جديد)` });
          continue;
        }
        const { id, ...rest } = e;
        // ما تغيّر شي؟ ما نكتب
        if (Object.entries(rest).every(([k, v]) => k === "updated_at" || JSON.stringify(v ?? null) === JSON.stringify(old[k] ?? null))) {
          unchanged++;
          continue;
        }
        const { error } = await db.from(cfg.table).update(rest).eq("id", id);
        if (error) errors.push({ row: 0, error: error.code === "23505" ? `«${String(rest.question ?? rest.word ?? rest.image_url ?? "")}» موجود بسطر ثاني` : error.message });
        else updated++;
      }
      return { added, skipped: fresh.length - added, updated, unchanged, errors: errors.slice(0, 100), errorCount: errors.length };
    }
    // كل لعبة بالأرقام: كم مرة انلعبت، كم لاعب، وكم وحدة كمّلوها للنتيجة
    case "game-stats": {
      const rows = (
        await all<{ kind: string; players: number; created_at: string; ended_at: string | null; outcome: string | null; lab: boolean }>(
          db,
          "game_sessions",
          "kind, players, created_at, ended_at, outcome, lab",
        )
      ).filter((r) => !r.lab);
      const week = since(7);
      const stale = since(0.125); // ٣ ساعات: لو ما خلصت للحين، الصفحة انسكرت بالنص
      const byKind: Record<
        string,
        { total: number; week: number; players: number; done: number; quit: number; closed: number; running: number; old: number; minutes: number; timed: number; last: string }
      > = {};
      for (const r of rows) {
        const k = (byKind[r.kind] ??= { total: 0, week: 0, players: 0, done: 0, quit: 0, closed: 0, running: 0, old: 0, minutes: 0, timed: 0, last: "" });
        k.total++;
        if (r.created_at >= week) k.week++;
        k.players += r.players;
        if (r.created_at > k.last) k.last = r.created_at;
        if (r.outcome === "done") k.done++;
        else if (r.outcome === "quit") k.quit++;
        else if (r.created_at < TRACK_FROM) k.old++;
        else if (r.created_at < stale) k.closed++;
        else k.running++;
        if (r.outcome === "done" && r.ended_at) {
          const m = (new Date(r.ended_at).getTime() - new Date(r.created_at).getTime()) / 60e3;
          if (m > 0 && m < 240) {
            k.minutes += m;
            k.timed++;
          }
        }
      }
      return {
        trackingSince: TRACK_FROM,
        games: Object.entries(byKind).map(([kind, k]) => ({
          kind,
          total: k.total,
          week: k.week,
          avgPlayers: k.total ? Math.round((k.players / k.total) * 10) / 10 : 0,
          done: k.done,
          quit: k.quit,
          closed: k.closed,
          running: k.running,
          old: k.old,
          avgMinutes: k.timed ? Math.round(k.minutes / k.timed) : null,
          last: k.last,
        })),
      };
    }
    // سجل الألعاب: كل الألعاب السابقة والحالية، بفلاتر وصفحات
    case "sessions-list": {
      // السجل ينمسح بعد ٩٠ يوم (مكتوب في صفحة الخصوصية)
      const old = since(90);
      await db.from("session_events").delete().lt("at", old);
      await db.from("game_sessions").update({ roster: null, last_state: null, results: null }).lt("created_at", old).not("roster", "is", null);
      const page = Math.max(0, Math.round(Number(body.page) || 0));
      const size = 30;
      let q = db
        .from("game_sessions")
        .select("id, host_uid, kind, players, created_at, ended_at, outcome, room_code, roster, events, lab, state_at", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * size, page * size + size - 1);
      const kind = typeof body.kind === "string" ? body.kind : "";
      if (kind) q = q.eq("kind", kind);
      const status = typeof body.status === "string" ? body.status : "";
      const stale = since(0.125);
      if (status === "live") q = q.is("ended_at", null).gte("created_at", stale);
      else if (status === "done") q = q.eq("outcome", "done");
      else if (status === "quit") q = q.eq("outcome", "quit");
      else if (status === "closed") q = q.is("ended_at", null).lt("created_at", stale);
      if (body.lab !== true) q = q.eq("lab", false);
      const host = typeof body.host === "string" ? body.host.trim().toLowerCase() : "";
      if (host) {
        const { data: hs } = await db.from("hosts").select("uid").or(`email.ilike.%${host.replace(/[%,()]/g, "")}%,name.ilike.%${host.replace(/[%,()]/g, "")}%`).limit(50);
        const uids = (hs ?? []).map((h) => h.uid as string);
        q = q.in("host_uid", uids.length ? uids : ["-"]);
      }
      const { data, error, count } = await q;
      if (error) throw new HttpError(500, error.message);
      const uids = [...new Set((data ?? []).map((r) => r.host_uid as string))];
      const { data: hosts } = uids.length ? await db.from("hosts").select("uid, name, email").in("uid", uids) : { data: [] };
      const who = new Map((hosts ?? []).map((h) => [h.uid as string, { name: h.name as string | null, email: h.email as string }]));
      return {
        total: count ?? 0,
        size,
        stale,
        sessions: (data ?? []).map((r) => ({ ...r, host: who.get(r.host_uid as string) ?? null })),
      };
    }
    // تفاصيل لعبة وحدة: اللاعبين وكل الأحداث وآخر حالة
    case "session-detail": {
      const id = Math.round(Number(body.id));
      if (!Number.isFinite(id) || id <= 0) throw new HttpError(400, "رقم غلط");
      const after = Math.max(0, Math.round(Number(body.after) || 0));
      const { data: s, error } = await db.from("game_sessions").select("*").eq("id", id).single();
      if (error || !s) throw new HttpError(404, "ما لقينا اللعبة");
      const [{ data: ev }, { data: h }] = await Promise.all([
        db.from("session_events").select("id, at, t, kind, player_id, player_name, data").eq("session_id", id).gt("id", after).order("id").limit(3000),
        db.from("hosts").select("name, email").eq("uid", s.host_uid as string).maybeSingle(),
      ]);
      return { session: { ...s, host: h ?? null }, events: ev ?? [], stale: since(0.125) };
    }
    // الغرف المفتوحة الحين (الشاشة تبلّغ كل دقيقة)
    case "live-rooms": {
      // ننظف القديم مرة كل ما أحد فتح الصفحة
      await db.from("live_rooms").delete().lt("updated_at", since(1));
      const { data, error } = await db
        .from("live_rooms")
        .select("code, host_uid, status, kind, players, started_at, updated_at")
        .gte("updated_at", new Date(Date.now() - 3 * 60e3).toISOString())
        .order("updated_at", { ascending: false });
      if (error) throw new HttpError(500, error.message);
      const uids = [...new Set((data ?? []).map((r) => r.host_uid as string))];
      const { data: hosts } = uids.length ? await db.from("hosts").select("uid, name, email").in("uid", uids) : { data: [] };
      const who = new Map((hosts ?? []).map((h) => [h.uid as string, (h.name as string | null) || (h.email as string)]));
      // اللعبة الشغالة في كل غرفة عشان نفتح تفاصيلها
      const codes = (data ?? []).map((r) => r.code as string);
      const { data: open } = codes.length
        ? await db.from("game_sessions").select("id, room_code, host_uid").in("room_code", codes).is("ended_at", null).gte("created_at", since(0.125)).order("id", { ascending: false })
        : { data: [] };
      const sess = new Map<string, number>();
      for (const o of open ?? []) {
        const key = `${o.room_code}|${o.host_uid}`;
        if (!sess.has(key)) sess.set(key, o.id as number);
      }
      return {
        rooms: (data ?? []).map((r) => ({ ...r, host: who.get(r.host_uid as string) ?? "", session: sess.get(`${r.code}|${r.host_uid}`) ?? null })),
      };
    }
    // إخفاء وإظهار الألعاب للناس
    case "games-list": {
      const { data, error } = await db.from("game_settings").select("kind, hidden, sort, badge, badge_at");
      if (error) throw new HttpError(500, error.message);
      const rows = data ?? [];
      return {
        hidden: rows.filter((r) => r.hidden).map((r) => r.kind),
        order: rows
          .filter((r) => r.sort !== null)
          .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
          .map((r) => r.kind),
        badges: Object.fromEntries(rows.filter((r) => r.badge && !badgeExpired(r.badge, r.badge_at)).map((r) => [r.kind, r.badge])),
      };
    }
    case "game-order": {
      const order = Array.isArray(body.order) ? body.order.map(String) : [];
      if (!order.length || order.length > 60 || order.some((k) => !/^[a-z0-9-]{2,30}$/.test(k)))
        throw new HttpError(400, "الترتيب غلط");
      const now = new Date().toISOString();
      const { error } = await db.from("game_settings").upsert(order.map((kind, i) => ({ kind, sort: i, updated_at: now })));
      if (error) throw new HttpError(500, error.message);
      revalidateTag(GAMES_TAG, { expire: 0 });
      return { ok: true };
    }
    case "game-badge": {
      const kind = String(body.kind ?? "");
      if (!/^[a-z0-9-]{2,30}$/.test(kind)) throw new HttpError(400, "اللعبة غلط");
      const badge = body.badge === "new" || body.badge === "soon" ? body.badge : null;
      const { error } = await db.from("game_settings").upsert({ kind, badge, badge_at: badge ? new Date().toISOString() : null, updated_at: new Date().toISOString() });
      if (error) throw new HttpError(500, error.message);
      revalidateTag(GAMES_TAG, { expire: 0 });
      return { ok: true };
    }
    // الإعلان أعلى الموقع
    case "banner-get": {
      const { data, error } = await db.from("site_settings").select("value, updated_at").eq("key", "banner").maybeSingle();
      if (error) throw new HttpError(500, error.message);
      return { banner: data?.value ?? null, updated_at: data?.updated_at ?? null };
    }
    case "banner-save": {
      const b = (body.banner ?? {}) as Record<string, unknown>;
      const text = String(b.text ?? "").trim().slice(0, 200);
      const tone = ["info", "party", "warn"].includes(String(b.tone)) ? String(b.tone) : "info";
      const link = String(b.link ?? "").trim().slice(0, 300) || null;
      if (link && !/^(https:\/\/|\/)/.test(link)) throw new HttpError(400, "الرابط لازم يبدأ بـ https:// أو /");
      const on = b.on === true;
      if (on && !text) throw new HttpError(400, "اكتب نص الإعلان");
      const { data: prev } = await db.from("site_settings").select("value").eq("key", "banner").maybeSingle();
      const old = (prev?.value ?? {}) as { id?: string; text?: string };
      // معرّف جديد لو تغير النص، عشان يرجع يطلع للي سكّروا الإعلان القديم
      const id = old.id && old.text === text ? old.id : crypto.randomUUID().slice(0, 8);
      const { error } = await db
        .from("site_settings")
        .upsert({ key: "banner", value: { id, text, tone, link, on }, updated_at: new Date().toISOString() });
      if (error) throw new HttpError(500, error.message);
      revalidateTag(BANNER_TAG, { expire: 0 });
      return { ok: true };
    }
    // صور «وين الصورة؟»
    case "geo-list": {
      const { data, error } = await db
        .from("geo_places")
        .select("id, mode, difficulty, image_url, lat, lng, place, credit, source_url, active, created_at")
        .order("difficulty")
        .order("created_at", { ascending: false });
      if (error) throw new HttpError(500, error.message);
      return { rows: data ?? [] };
    }
    case "geo-save": {
      const r = (body.row ?? {}) as Record<string, unknown>;
      const str = (k: string, max: number) => String(r[k] ?? "").trim().slice(0, max);
      const mode = ["saudi", "gulf", "world"].includes(String(r.mode)) ? String(r.mode) : "saudi";
      const row = {
        mode,
        difficulty: Math.min(3, Math.max(1, Math.round(Number(r.difficulty) || 2))),
        image_url: str("image_url", 600),
        lat: Number(r.lat),
        lng: Number(r.lng),
        place: str("place", 120),
        credit: str("credit", 200) || null,
        source_url: str("source_url", 600) || null,
        active: r.active !== false,
      };
      if (!/^https:\/\//.test(row.image_url)) throw new HttpError(400, "ارفع الصورة أول");
      if (!row.place) throw new HttpError(400, "اكتب اسم المكان");
      if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng)) throw new HttpError(400, "حدد المكان على الخريطة");
      if (!inBounds({ lat: row.lat, lng: row.lng }, mapOf(mode))) throw new HttpError(400, "المكان برا خريطة هالمنطقة");
      if (row.source_url && !/^https?:\/\//.test(row.source_url)) throw new HttpError(400, "المصدر لازم رابط");
      const id = typeof r.id === "string" && r.id ? uuid(r.id) : null;
      const { error } = id ? await db.from("geo_places").update(row).eq("id", id) : await db.from("geo_places").insert(row);
      if (error) throw new HttpError(500, error.code === "23505" ? "الصورة هذي موجودة من قبل" : error.message);
      return { ok: true };
    }
    case "geo-delete": {
      const { error } = await db.from("geo_places").delete().eq("id", uuid(body.id));
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }
    // كلمات «برا السالفة» وبطاقات «ولا كلمة»
    case "words-list": {
      const [ow, tc] = await Promise.all([
        db.from("outsider_words").select("id, category, word, active").order("category").order("sort").order("created_at"),
        db.from("taboo_cards").select("id, word, taboo, active, difficulty").order("sort").order("created_at"),
      ]);
      if (ow.error || tc.error) throw new HttpError(500, (ow.error ?? tc.error)!.message);
      return { outsider: ow.data ?? [], taboo: tc.data ?? [] };
    }
    case "word-save": {
      const r = (body.row ?? {}) as Record<string, unknown>;
      const clean = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
      const id = typeof r.id === "string" && r.id ? uuid(r.id) : null;
      const active = r.active !== false;
      let res;
      if (body.game === "outsider") {
        const category = String(r.category ?? "");
        if (!OUTSIDER_CATEGORIES.some((c) => c.id === category)) throw new HttpError(400, "الفئة غلط");
        const word = clean(r.word);
        if (!word) throw new HttpError(400, "اكتب الكلمة");
        const row = { category, word, active };
        res = id ? await db.from("outsider_words").update(row).eq("id", id) : await db.from("outsider_words").insert(row);
      } else if (body.game === "taboo") {
        const word = clean(r.word);
        const taboo = (Array.isArray(r.taboo) ? r.taboo : []).map(clean);
        if (!word) throw new HttpError(400, "اكتب الكلمة");
        if (taboo.length !== 4 || taboo.some((t) => !t)) throw new HttpError(400, "لازم ٤ كلمات ممنوعة");
        if (new Set([word, ...taboo]).size !== 5) throw new HttpError(400, "فيه كلمة مكررة");
        const difficulty = Math.min(3, Math.max(1, Math.round(Number(r.difficulty) || 1)));
        const row = { word, taboo, active, difficulty };
        res = id ? await db.from("taboo_cards").update(row).eq("id", id) : await db.from("taboo_cards").insert(row);
      } else throw new HttpError(400, "اللعبة غلط");
      if (res.error) throw new HttpError(500, res.error.code === "23505" ? "الكلمة موجودة من قبل" : res.error.message);
      return { ok: true };
    }
    case "word-delete": {
      const table = body.game === "outsider" ? "outsider_words" : body.game === "taboo" ? "taboo_cards" : null;
      if (!table) throw new HttpError(400, "اللعبة غلط");
      const { error } = await db.from(table).delete().eq("id", uuid(body.id));
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }
    case "game-toggle": {
      const kind = String(body.kind ?? "");
      if (!/^[a-z0-9-]{2,30}$/.test(kind)) throw new HttpError(400, "اللعبة غلط");
      const { error } = await db
        .from("game_settings")
        .upsert({ kind, hidden: body.hidden === true, updated_at: new Date().toISOString() });
      if (error) throw new HttpError(500, error.message);
      revalidateTag(GAMES_TAG, { expire: 0 });
      return { ok: true };
    }
    // الدفع: الباقات وأسعارها وآخر العمليات
    case "pay-list": {
      const [plans, pays] = await Promise.all([
        db.from("plans").select("id, name, hours, price, sort, active").order("sort"),
        db.from("payments").select("id, email, plan, amount, status, created_at, paid_at").order("created_at", { ascending: false }).limit(100),
      ]);
      if (plans.error) throw new HttpError(500, plans.error.message);
      const paid = (pays.data ?? []).filter((p) => p.status === "paid");
      return {
        on: Boolean(process.env.MOYASAR_SECRET_KEY),
        plans: plans.data,
        payments: pays.data ?? [],
        paidTotal: paid.reduce((n, p) => n + p.amount, 0),
        paidCount: paid.length,
      };
    }
    case "plan-update": {
      const id = String(body.id ?? "");
      const price = Math.round(Number(body.price));
      const hours = Math.round(Number(body.hours));
      const name = String(body.name ?? "").trim().slice(0, 40);
      if (!id || !name) throw new HttpError(400, "الاسم ناقص");
      if (!(price >= 100 && price <= 100000)) throw new HttpError(400, "السعر لازم بين ١ و ١٠٠٠ ريال");
      if (!(hours >= 1 && hours <= 24 * 366)) throw new HttpError(400, "المدة غلط");
      const { error } = await db
        .from("plans")
        .update({ name, price, hours, active: body.active !== false, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new HttpError(500, error.message);
      return { ok: true };
    }
    // أكواد التفعيل (متجر سلة)
    case "codes": {
      const [flags, rows, recent] = await Promise.all([
        siteFlags(),
        db.from("redeem_codes").select("plan, used_at, disabled"),
        db.from("redeem_codes").select("code, plan, used_email, used_at").not("used_at", "is", null).order("used_at", { ascending: false }).limit(30),
      ]);
      if (rows.error) throw new HttpError(500, rows.error.message);
      const stats: Record<string, { total: number; used: number; left: number; disabled: number }> = {};
      for (const r of rows.data ?? []) {
        const s = (stats[r.plan] ??= { total: 0, used: 0, left: 0, disabled: 0 });
        s.total++;
        if (r.disabled) s.disabled++;
        else if (r.used_at) s.used++;
        else s.left++;
      }
      return { flags, stats, recent: recent.data ?? [] };
    }
    case "codes-generate": {
      const plan = String(body.plan ?? "");
      const count = Math.round(Number(body.count));
      if (!(count >= 1 && count <= 2000)) throw new HttpError(400, "العدد لازم بين ١ و ٢٠٠٠");
      const { data: p } = await db.from("plans").select("id").eq("id", plan).single();
      if (!p) throw new HttpError(400, "الباقة مو موجودة");
      const batch = `${plan}-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
      const set = new Set<string>();
      while (set.size < count) set.add(newCode());
      const codes = [...set];
      for (let i = 0; i < codes.length; i += 500) {
        const { error } = await db.from("redeem_codes").insert(codes.slice(i, i + 500).map((code) => ({ code, plan, batch })));
        if (error) throw new HttpError(500, error.message);
      }
      return { batch, codes };
    }
    case "codes-export": {
      const plan = String(body.plan ?? "");
      const { data, error } = await db.from("redeem_codes").select("code").eq("plan", plan).is("used_at", null).eq("disabled", false).order("created_at").limit(5000);
      if (error) throw new HttpError(500, error.message);
      return { codes: (data ?? []).map((r) => r.code) };
    }
    case "codes-disable": {
      const code = normalizeCode(String(body.code ?? ""));
      if (!code) throw new HttpError(400, "الكود غلط");
      const { data, error } = await db.from("redeem_codes").update({ disabled: body.on !== true }).eq("code", code).select("code, used_by");
      if (error) throw new HttpError(500, error.message);
      if (!data?.length) throw new HttpError(404, "الكود مو موجود");
      // لو الكود انستخدم: نوقف التذكرة اللي فعّلها بعد (مثلاً لو استرجع فلوسه من سلة)
      if (body.on !== true && data[0].used_by) await db.from("passes").update({ ends_at: new Date().toISOString() }).eq("code", code).gt("ends_at", new Date().toISOString());
      return { ok: true };
    }
    case "codes-flags": {
      const store = body.store === null || body.store === "" ? null : String(body.store ?? "").trim();
      if (store && !/^https:\/\/[^\s]+$/.test(store)) throw new HttpError(400, "رابط المتجر لازم يبدأ بـ https://");
      await setFlags({
        ...(typeof body.codes === "boolean" ? { codes: body.codes } : {}),
        ...(body.store !== undefined ? { store } : {}),
      });
      return { ok: true };
    }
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
