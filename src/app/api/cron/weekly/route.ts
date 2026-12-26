import { adminDb } from "@/lib/server";
import { sendReport, weeklyReport } from "@/lib/weekly-report";

/**
 * التقرير الأسبوعي: Vercel يناديه كل أحد ٩ الصبح بتوقيت الرياض (vercel.json).
 * Vercel يرسل CRON_SECRET في الهيدر، ومحد غيره يقدر يشغّله.
 */
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "ممنوع" }, { status: 401 });
  }
  try {
    const db = adminDb();
    const report = await weeklyReport(db);
    const sent = await sendReport(report);
    // تنظيف: الأعطال الأقدم من ٩٠ يوم
    await db.from("site_errors").delete().lt("at", new Date(Date.now() - 90 * 864e5).toISOString());
    return Response.json({ ok: true, ...sent, totals: report.totals });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e instanceof Error ? e.message : "صار خطأ" }, { status: 500 });
  }
}
