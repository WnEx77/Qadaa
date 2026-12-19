// يقرأ data/categories.csv و data/questions.csv، يفحصها، ويكتب supabase/seed.sql
// التشغيل: npm run seed
import { readFileSync, writeFileSync } from "node:fs";

/** قارئ CSV بسيط يدعم علامات التنصيص والفواصل داخل النص */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c !== "")) rows.push(row);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const sql = (v) => (v === "" || v == null ? "null" : `'${String(v).replace(/'/g, "''")}'`);

const categories = parseCsv(readFileSync("data/categories.csv", "utf8"));
const questions = parseCsv(readFileSync("data/questions.csv", "utf8"));

const catIds = new Set(categories.map((c) => c.id));
const problems = [];
const seen = new Set();
questions.forEach((q, i) => {
  const line = i + 2;
  if (!catIds.has(q.category)) problems.push(`سطر ${line}: فئة غير معروفة "${q.category}"`);
  if (!["1", "2", "3"].includes(q.difficulty)) problems.push(`سطر ${line}: الصعوبة لازم ١ أو ٢ أو ٣`);
  if (!q.question || !q.answer) problems.push(`سطر ${line}: السؤال أو الجواب فاضي`);
  const wrongs = [q.wrong1, q.wrong2, q.wrong3].filter(Boolean);
  if (wrongs.includes(q.answer)) problems.push(`سطر ${line}: الجواب الصح مكرر في الخيارات الغلط`);
  if (new Set(wrongs).size !== wrongs.length) problems.push(`سطر ${line}: خيارات غلط مكررة`);
  const key = `${q.category}|${q.question}`;
  if (seen.has(key)) problems.push(`سطر ${line}: سؤال مكرر`);
  seen.add(key);
});

if (problems.length) {
  console.error(`فيه ${problems.length} مشكلة:\n` + problems.join("\n"));
  process.exit(1);
}

const out = [
  "-- ملف مولّد تلقائياً من مجلد data. لا تعدّله يدوياً: عدّل ملفات CSV وشغّل npm run seed",
  "begin;",
  "insert into public.categories (id, name, emoji, sort) values",
  categories.map((c) => `  (${sql(c.id)}, ${sql(c.name)}, ${sql(c.emoji)}, ${Number(c.sort) || 100})`).join(",\n"),
  "on conflict (id) do update set name = excluded.name, emoji = excluded.emoji, sort = excluded.sort;",
  "",
  "insert into public.questions (category, difficulty, question, answer, wrong1, wrong2, wrong3, hint, image_url, source) values",
  questions
    .map(
      (q) =>
        `  (${sql(q.category)}, ${Number(q.difficulty)}, ${sql(q.question)}, ${sql(q.answer)}, ${sql(q.wrong1)}, ${sql(q.wrong2)}, ${sql(q.wrong3)}, ${sql(q.hint)}, ${sql(q.image_url)}, ${sql(q.source)})`,
    )
    .join(",\n"),
  "on conflict (category, question) do update set difficulty = excluded.difficulty, answer = excluded.answer,",
  "  wrong1 = excluded.wrong1, wrong2 = excluded.wrong2, wrong3 = excluded.wrong3, hint = excluded.hint,",
  "  image_url = excluded.image_url, source = excluded.source;",
  "commit;",
  "",
].join("\n");

writeFileSync("supabase/seed.sql", out);
console.log(`✓ ${categories.length} فئات و ${questions.length} سؤال ← supabase/seed.sql`);
