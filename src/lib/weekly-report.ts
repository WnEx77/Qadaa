import type { SupabaseClient } from "@supabase/supabase-js";
import { GAME_TITLES } from "./room";

/**
 * التقرير الأسبوعي للإدارة: يوصل إيميلات ADMIN_EMAILS كل أحد الصبح (vercel.json)،
 * ويتولّد كذلك من لوحة الإدارة (نظرة عامة) للمعاينة أو الإرسال يدوي.
 * الإرسال عن طريق Resend: يحتاج RESEND_API_KEY في Vercel (صاحب الموقع يحطه بنفسه).
 */

const DAY = 864e5;
const STALE = 3 * 3600e3; // لعبة ما خلصت بعد ٣ ساعات = انسكرت الصفحة بالنص
/** تتبّع نهاية الألعاب بدأ هنا: الأقدم ما نعرف كيف خلصت، فما تنحسب «انقفلت» */
const TRACK_FROM = "2026-12-23T08:30:00.000Z";

type Session = { id: number; host_uid: string; kind: string; players: number; created_at: string; ended_at: string | null; outcome: string | null; roster: { id?: string }[] | null };
type Feedback = { kind: string; message: string; category: string | null; question_text: string | null; status: string | null; created_at: string };
type SiteError = { source: string; place: string | null; message: string };

const ar = (n: number) => n.toLocaleString("ar-SA");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const dateAr = (d: Date) => d.toLocaleDateString("ar-SA-u-ca-gregory", { day: "numeric", month: "long", timeZone: "Asia/Riyadh" });

/** يجيب كل الصفوف حتى لو فوق الألف */
async function rows<T>(build: (from: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

function change(now: number, before: number) {
  if (!before) return now ? "جديد" : "—";
  const p = Math.round(((now - before) / before) * 100);
  return p === 0 ? "نفس الأسبوع اللي قبله" : `${p > 0 ? "▲" : "▼"} ${ar(Math.abs(p))}٪ عن الأسبوع اللي قبله`;
}

export async function weeklyReport(db: SupabaseClient, now = new Date()) {
  const end = now.getTime();
  const start = new Date(end - 7 * DAY).toISOString();
  const prevStart = new Date(end - 14 * DAY).toISOString();
  const endIso = now.toISOString();

  // لعب الإدارة نفسها (تجارب من حساب الأدمن) ما ينحسب
  const admins = adminEmails();
  const { data: adminHosts } = admins.length ? await db.from("hosts").select("uid").in("email", admins) : { data: [] };
  const adminUids = new Set((adminHosts ?? []).map((h) => h.uid as string));
  const notAdmin = <T extends { uid?: string; host_uid?: string }>(r: T) => !adminUids.has(r.host_uid ?? r.uid ?? "");

  const [allSessions, hostRows, feedback, pending, errors] = await Promise.all([
    rows<Session>((f) =>
      db.from("game_sessions").select("id, host_uid, kind, players, created_at, ended_at, outcome, roster").eq("lab", false).gte("created_at", prevStart).lt("created_at", endIso).range(f, f + 999),
    ),
    rows<{ uid: string; first_seen: string }>((f) => db.from("hosts").select("uid, first_seen").gte("first_seen", prevStart).lt("first_seen", endIso).range(f, f + 999)),
    rows<Feedback>((f) => db.from("feedback").select("kind, message, category, question_text, status, created_at").gte("created_at", start).order("created_at", { ascending: false }).range(f, f + 999)),
    db.from("feedback").select("id", { count: "exact", head: true }).neq("status", "done"),
    rows<SiteError>((f) => db.from("site_errors").select("source, place, message").gte("at", start).range(f, f + 999)),
  ]);

  const sessions = allSessions.filter(notAdmin);
  const hostsNew = hostRows.filter(notAdmin);
  const newHosts = { count: hostsNew.filter((h) => h.first_seen >= start).length };
  const prevNewHosts = { count: hostsNew.filter((h) => h.first_seen < start).length };
  const week = sessions.filter((s) => s.created_at >= start);
  const prev = sessions.filter((s) => s.created_at < start);
  // اللاعبين بدون تكرار: كل جوال له رقم ثابت في قائمة اللاعبين (تنحفظ من ٢٦ ديسمبر).
  // الألعاب الأقدم ما لها قائمة، فنحسب عدد اللي دخلوها (ممكن يتكرر نفس الشخص)
  const sum = (l: Session[]) => {
    const ids = new Set<string>();
    let unknown = 0;
    for (const s of l) {
      const r = Array.isArray(s.roster) ? s.roster.filter((p) => p?.id) : null;
      if (r && r.length) for (const p of r) ids.add(p.id!);
      else unknown += s.players || 0;
    }
    return {
      games: l.length,
      players: ids.size + unknown,
      exact: unknown === 0,
      entries: l.reduce((a, s) => a + (s.players || 0), 0),
      hosts: new Set(l.map((s) => s.host_uid)).size,
    };
  };
  const w = sum(week);
  const p = sum(prev);

  // الألعاب
  const byKind = new Map<string, { n: number; done: number; quit: number; closed: number; players: number }>();
  for (const s of week) {
    const k = byKind.get(s.kind) ?? { n: 0, done: 0, quit: 0, closed: 0, players: 0 };
    k.n++;
    k.players += s.players || 0;
    if (s.outcome === "done") k.done++;
    else if (s.outcome === "quit") k.quit++;
    else if (s.created_at >= TRACK_FROM && end - new Date(s.created_at).getTime() > STALE) k.closed++;
    byKind.set(s.kind, k);
  }
  const kinds = [...byKind.entries()].sort((a, b) => b[1].n - a[1].n);
  const title = (k: string) => GAME_TITLES[k as keyof typeof GAME_TITLES] ?? k;

  // الفئات: من سجل كل لعبة (كل فئة تنحسب مرة وحدة بكل لعبة)
  const ids = week.map((s) => s.id);
  const catCount = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const ev = await rows<{ session_id: number; data: { category?: unknown; categories?: unknown } | null }>((f) =>
      db.from("session_events").select("session_id, data").in("session_id", chunk).eq("kind", "state").or("data->category.not.is.null,data->categories.not.is.null").range(f, f + 999),
    );
    const seen = new Set<string>();
    for (const e of ev) {
      const list = [e.data?.category, ...(Array.isArray(e.data?.categories) ? e.data.categories : [])];
      for (const c of list) {
        if (typeof c !== "string" || !c || seen.has(`${e.session_id}|${c}`)) continue;
        seen.add(`${e.session_id}|${c}`);
        catCount.set(c, (catCount.get(c) ?? 0) + 1);
      }
    }
  }
  const cats = [...catCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  // البلاغات والملاحظات
  const reports = feedback.filter((f) => f.kind === "report");
  const suggestions = feedback.filter((f) => f.kind === "suggestion");
  const latest = feedback.slice(0, 8);

  // الأعطال: نجمع نفس الرسالة بنفس المكان
  const errMap = new Map<string, { source: string; place: string; message: string; n: number }>();
  for (const e of errors) {
    const key = `${e.source}|${e.place ?? ""}|${e.message}`;
    const x = errMap.get(key) ?? { source: e.source, place: e.place ?? "", message: e.message, n: 0 };
    x.n++;
    errMap.set(key, x);
  }
  const errs = [...errMap.values()].sort((a, b) => b.n - a.n).slice(0, 10);

  // ——— الإيميل ———
  const range = `${dateAr(new Date(end - 7 * DAY))} – ${dateAr(new Date(end - 1000))}`;
  const subject = `قعدة: تقرير الأسبوع (${range})`;
  const card = (label: string, value: number, note: string) =>
    `<td style="padding:6px;width:25%"><div style="background:#fff;border-radius:16px;padding:14px;text-align:center"><div style="font-size:28px;font-weight:bold;color:#C8102E">${ar(value)}</div><div style="font-size:14px;margin-top:2px">${label}</div><div style="font-size:12px;opacity:.65;margin-top:4px">${note}</div></div></td>`;
  const section = (head: string, body: string) =>
    `<div style="background:#fff;border-radius:16px;padding:16px 18px;margin:14px 6px"><div style="font-size:18px;font-weight:bold;margin-bottom:10px">${head}</div>${body}</div>`;
  const table = (cols: string[], data: string[][]) =>
    `<table style="width:100%;border-collapse:collapse;font-size:14px"><tr>${cols.map((c) => `<th style="text-align:right;padding:6px 4px;border-bottom:2px solid #F1E4D3;opacity:.7;font-weight:normal">${c}</th>`).join("")}</tr>${data
      .map((r) => `<tr>${r.map((c) => `<td style="padding:6px 4px;border-bottom:1px solid #F6EDE1">${c}</td>`).join("")}</tr>`)
      .join("")}</table>`;
  const empty = (t: string) => `<div style="opacity:.6">${t}</div>`;

  const gamesHtml = kinds.length
    ? table(
        ["اللعبة", "مرات", "كمّلوها", "طلعوا", "انقفلت", "معدل اللاعبين"],
        kinds.map(([k, v]) => [esc(title(k)), ar(v.n), ar(v.done), ar(v.quit), ar(v.closed), ar(Math.round((v.players / v.n) * 10) / 10)]),
      )
    : empty("ما انلعب شي هالأسبوع.");
  const worst = kinds.filter(([, v]) => v.n >= 3).sort((a, b) => b[1].quit + b[1].closed - b[1].done - (a[1].quit + a[1].closed - a[1].done))[0];
  const worstNote =
    worst && worst[1].quit + worst[1].closed > worst[1].done
      ? `<div style="margin-top:10px;font-size:14px">⚠️ أكثر لعبة يطلعون منها قبل النهاية: <b>${esc(title(worst[0]))}</b> (${ar(worst[1].quit + worst[1].closed)} من ${ar(worst[1].n)}).</div>`
      : "";
  const catsHtml = cats.length ? table(["الفئة", "انلعبت في"], cats.map(([c, n]) => [esc(c), `${ar(n)} لعبة`])) : empty("ما فيه فئات مسجّلة هالأسبوع (تسجيل الفئات بدأ ٢٦ ديسمبر).");
  const fbHtml =
    `<div style="font-size:14px;margin-bottom:8px">🚩 بلاغات أسئلة: <b>${ar(reports.length)}</b> · 💡 اقتراحات وآراء: <b>${ar(suggestions.length)}</b> · ⏳ تنتظر ردك (الكل): <b>${ar(pending.count ?? 0)}</b></div>` +
    (latest.length
      ? latest
          .map(
            (f) =>
              `<div style="border-top:1px solid #F6EDE1;padding:8px 0;font-size:14px"><span style="opacity:.6">${f.kind === "report" ? "🚩 بلاغ" : "💡 اقتراح"}${f.category ? ` · ${esc(f.category)}` : ""}</span><br>${f.question_text ? `<span style="opacity:.75">${esc(f.question_text.slice(0, 120))}</span><br>` : ""}${esc(f.message.slice(0, 300))}</div>`,
          )
          .join("")
      : empty("ما وصل شي هالأسبوع."));
  const errHtml = errs.length
    ? `<div style="font-size:14px;margin-bottom:8px">المجموع: <b>${ar(errors.length)}</b> خطأ</div>` +
      table(["وين", "الخطأ", "كم مرة"], errs.map((e) => [esc(`${e.source === "client" ? "📱" : "🖥️"} ${e.place}`), esc(e.message.slice(0, 160)), ar(e.n)]))
    : empty("✅ ما صار ولا خطأ هالأسبوع.");

  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><body style="margin:0;background:#FFF5EA;font-family:Tahoma,Arial,sans-serif;color:#3B2416">
<div style="max-width:640px;margin:0 auto;padding:20px 10px" dir="rtl">
  <div style="text-align:center;padding:8px 0 14px"><div style="font-size:30px;font-weight:bold;color:#C8102E">قعدة</div><div style="font-size:16px;margin-top:4px">تقرير الأسبوع · ${range}</div></div>
  <table style="width:100%;border-collapse:collapse"><tr>
    ${card("لعبة انلعبت", w.games, change(w.games, p.games))}
    ${card(w.exact ? "لاعب (بدون تكرار)" : "لاعب (تقريبي)", w.players, w.exact ? change(w.players, p.players) : "بعضهم ممكن انحسب أكثر من مرة")}
    ${card("شاشة لعبت", w.hosts, change(w.hosts, p.hosts))}
    ${card("مستخدم جديد", newHosts.count ?? 0, change(newHosts.count ?? 0, prevNewHosts.count ?? 0))}
  </tr></table>
  ${section("🎮 الألعاب", gamesHtml + worstNote)}
  ${section("📚 أكثر الفئات", catsHtml)}
  ${section("💬 البلاغات والملاحظات", fbHtml)}
  ${section("🛠️ الأعطال", errHtml)}
  <div style="text-align:center;margin:18px 0 6px"><a href="https://qaada.app/admin" style="background:#C8102E;color:#fff;text-decoration:none;padding:12px 26px;border-radius:14px;font-size:16px;font-weight:bold">افتح لوحة الإدارة</a></div>
  <div style="text-align:center;font-size:12px;opacity:.55;margin-top:14px">ما ينحسب فيه لعب الإدارة ولا لوحة التجربة. «شاشة لعبت» = حسابات فتحت غرفة ولعبت. يوصلك كل أحد الصبح.</div>
</div></body></html>`;

  const text = [
    subject,
    `ألعاب: ${w.games} · لاعبين: ${w.players} · شاشات: ${w.hosts} · مستخدمين جدد: ${newHosts.count ?? 0}`,
    `بلاغات: ${reports.length} · اقتراحات: ${suggestions.length} · أعطال: ${errors.length}`,
    "https://qaada.app/admin",
  ].join("\n");

  return { subject, html, text, totals: { games: w.games, players: w.players, hosts: w.hosts, newHosts: newHosts.count ?? 0, reports: reports.length, errors: errors.length } };
}

export function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** يرسل التقرير لإيميلات الإدارة عن طريق Resend */
export async function sendReport(r: { subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY ناقص في إعدادات Vercel");
  const to = adminEmails();
  if (!to.length) throw new Error("ADMIN_EMAILS فاضي");
  const from = process.env.REPORT_FROM || "قعدة <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject: r.subject, html: r.html, text: r.text }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) throw new Error(`Resend: ${body.message ?? res.status}`);
  return { id: body.id, to: to.length };
}
