/**
 * رفع وتصدير بالجملة (إكسل) لمحتوى الألعاب: خمّنها، كلمات برا السالفة، بطاقات ولا كلمة، صور وين الصورة.
 * نفس التحقق يشتغل بالمتصفح (قبل الرفع) وبالسيرفر (قبل الحفظ).
 */
import { MAPS } from "./geo-maps";
import { OUTSIDER_CATEGORIES } from "./words";

export type BulkSet = "guess" | "outsider" | "taboo" | "geo";
type Row = Record<string, unknown>;
export type Clean = { ok: true; row: Row; id: string | null } | { ok: false; error: string };

export const BULK: Record<
  BulkSet,
  { title: string; table: string; columns: string[]; required: string[]; unique: string; widths: number[]; example: Row }
> = {
  guess: {
    title: "أسئلة خمّنها",
    table: "guess_questions",
    columns: ["id", "mode", "category", "question", "note", "unit", "answer", "explanation", "source_url", "as_of", "difficulty", "active"],
    required: ["mode", "question", "unit", "answer"],
    unique: "question",
    widths: [38, 9, 14, 60, 26, 14, 14, 40, 40, 8, 9, 8],
    example: { mode: "saudi", category: "أكل", question: "كم حبة تمر تنتج النخلة بالسنة تقريباً؟", unit: "كيلو", answer: 60, source_url: "https://example.com", difficulty: 2 },
  },
  outsider: {
    title: "كلمات برا السالفة",
    table: "outsider_words",
    columns: ["id", "category", "word", "active"],
    required: ["category", "word"],
    unique: "category,word",
    widths: [38, 14, 24, 8],
    example: { category: OUTSIDER_CATEGORIES[0]?.id ?? "", word: "مثال" },
  },
  taboo: {
    title: "بطاقات ولا كلمة",
    table: "taboo_cards",
    columns: ["id", "word", "taboo1", "taboo2", "taboo3", "taboo4", "active"],
    required: ["word", "taboo1", "taboo2", "taboo3", "taboo4"],
    unique: "word",
    widths: [38, 20, 16, 16, 16, 16, 8],
    example: { word: "قهوة", taboo1: "دلة", taboo2: "فنجال", taboo3: "هيل", taboo4: "تمر" },
  },
  geo: {
    title: "صور وين الصورة؟",
    table: "geo_places",
    columns: ["id", "mode", "difficulty", "place", "lat", "lng", "image_url", "credit", "source_url", "active"],
    required: ["mode", "place", "lat", "lng", "image_url"],
    unique: "image_url",
    widths: [38, 9, 9, 30, 12, 12, 60, 40, 50, 8],
    example: { mode: "saudi", difficulty: 2, place: "قصر المصمك، الرياض", lat: 24.6312, lng: 46.7134, image_url: "https://…" },
  },
};

const str = (r: Row, k: string, max: number) =>
  String(r[k] ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, max);
const num = (v: unknown) => (v === "" || v == null ? NaN : Number(String(v).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".").replace(/[,،]/g, "")));
/** active: فاضي أو ١ أو «نعم» = مفعّل، و٠ أو «لا» = موقوف */
const isActive = (v: unknown) => !["0", "false", "لا", "no", "موقوف"].includes(String(v ?? "").trim().toLowerCase());
const idOf = (v: unknown) => {
  const s = String(v ?? "").trim();
  return /^[0-9a-f-]{36}$/i.test(s) ? s : null;
};
const inside = (mode: string, lat: number, lng: number) => {
  const b = MAPS[mode as keyof typeof MAPS]?.bounds;
  return !b || (lat >= b.lat[0] && lat <= b.lat[1] && lng >= b.lng[0] && lng <= b.lng[1]);
};

/** يتحقق من سطر ويرجّعه جاهز للحفظ، أو سبب الرفض بكلام واضح */
export function cleanRow(set: BulkSet, r: Row): Clean {
  const id = idOf(r.id);
  const active = isActive(r.active);
  if (set === "guess") {
    const mode = str(r, "mode", 10).toLowerCase();
    const row = {
      mode,
      category: str(r, "category", 40) || "منوّع",
      question: str(r, "question", 300),
      note: str(r, "note", 200) || null,
      unit: str(r, "unit", 30),
      answer: num(r.answer),
      explanation: str(r, "explanation", 400) || null,
      source_url: str(r, "source_url", 500),
      as_of: Number.isFinite(num(r.as_of)) ? Math.round(num(r.as_of)) : null,
      difficulty: Math.min(3, Math.max(1, Math.round(num(r.difficulty)) || 2)),
      active,
      updated_at: new Date().toISOString(),
    };
    if (!["saudi", "gulf", "world"].includes(mode)) return { ok: false, error: "mode لازم saudi أو gulf أو world" };
    if (!row.question) return { ok: false, error: "السؤال فاضي" };
    if (!row.unit) return { ok: false, error: "الوحدة فاضية" };
    if (!(row.answer > 0)) return { ok: false, error: "الجواب لازم رقم أكبر من صفر" };
    if (!/^https?:\/\//.test(row.source_url)) return { ok: false, error: "المصدر لازم رابط" };
    return { ok: true, row, id };
  }
  if (set === "outsider") {
    const category = str(r, "category", 40);
    const word = str(r, "word", 40);
    if (!OUTSIDER_CATEGORIES.some((c) => c.id === category))
      return { ok: false, error: `الفئة لازم وحدة من: ${OUTSIDER_CATEGORIES.map((c) => c.id).join("، ")}` };
    if (!word) return { ok: false, error: "الكلمة فاضية" };
    return { ok: true, row: { category, word, active }, id };
  }
  if (set === "taboo") {
    const word = str(r, "word", 40);
    const taboo = [1, 2, 3, 4].map((i) => str(r, `taboo${i}`, 40));
    if (!word) return { ok: false, error: "الكلمة فاضية" };
    if (taboo.some((t) => !t)) return { ok: false, error: "لازم ٤ كلمات ممنوعة" };
    if (new Set([word, ...taboo]).size !== 5) return { ok: false, error: "فيه كلمة مكررة" };
    return { ok: true, row: { word, taboo, active }, id };
  }
  const mode = str(r, "mode", 10).toLowerCase() || "saudi";
  const row = {
    mode,
    difficulty: Math.min(3, Math.max(1, Math.round(num(r.difficulty)) || 2)),
    place: str(r, "place", 120),
    lat: num(r.lat),
    lng: num(r.lng),
    image_url: str(r, "image_url", 600),
    credit: str(r, "credit", 200) || null,
    source_url: str(r, "source_url", 600) || null,
    active,
  };
  if (!["saudi", "gulf", "world"].includes(mode)) return { ok: false, error: "mode لازم saudi أو gulf أو world" };
  if (!row.place) return { ok: false, error: "اسم المكان فاضي" };
  if (!/^https:\/\//.test(row.image_url)) return { ok: false, error: "image_url لازم رابط https" };
  if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng)) return { ok: false, error: "lat و lng لازم أرقام" };
  if (!inside(mode, row.lat, row.lng)) return { ok: false, error: "المكان برا خريطة هالمنطقة (تأكد من lat و lng)" };
  if (row.source_url && !/^https?:\/\//.test(row.source_url)) return { ok: false, error: "المصدر لازم رابط" };
  return { ok: true, row, id };
}

/** الصف كما ينحفظ بالقاعدة ← أعمدة الإكسل */
export function toSheetRow(set: BulkSet, r: Row): Row {
  if (set === "taboo") {
    const t = (r.taboo as string[] | null) ?? [];
    return { id: r.id, word: r.word, taboo1: t[0], taboo2: t[1], taboo3: t[2], taboo4: t[3], active: r.active };
  }
  return r;
}

/** المفتاح اللي يميّز السطر (عشان نكشف المكرر داخل نفس الملف) */
export function uniqueKey(set: BulkSet, row: Row) {
  return BULK[set].unique
    .split(",")
    .map((k) => String(row[k] ?? "").toLowerCase())
    .join("|");
}
