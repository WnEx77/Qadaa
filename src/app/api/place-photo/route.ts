import { GPLACE, type PlacePhoto, placePhoto } from "@/lib/places";
import { HttpError, adminDb } from "@/lib/server";

/** صورة مكان من قوقل لسؤال موجود. ما نخدم إلا الأماكن اللي في جدول الأسئلة، عشان محد يستهلك المفتاح */

const memo = new Map<string, { at: number; p: PlacePhoto }>();
const TTL = 30 * 60 * 1000; // رابط قوقل المؤقت يعيش أطول من كذا

export async function GET(req: Request) {
  try {
    const src = new URL(req.url).searchParams.get("src") ?? "";
    const m = GPLACE.exec(src);
    if (!m) throw new HttpError(400, "رابط غلط");
    const hit = memo.get(src);
    if (hit && Date.now() - hit.at < TTL) return Response.json(hit.p, { headers: { "Cache-Control": "private, max-age=1800" } });
    const { count } = await adminDb().from("questions").select("id", { count: "exact", head: true }).eq("image_url", src);
    if (!count) throw new HttpError(404, "الصورة مو لسؤال");
    const p = await placePhoto(m[1], Number(m[2] ?? 0));
    memo.set(src, { at: Date.now(), p });
    if (memo.size > 500) memo.delete(memo.keys().next().value as string);
    return Response.json(p, { headers: { "Cache-Control": "private, max-age=1800" } });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return Response.json({ error: e instanceof Error ? e.message : "خطأ" }, { status });
  }
}
