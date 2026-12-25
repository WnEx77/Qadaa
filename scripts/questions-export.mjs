// يسحب الأسئلة المفعّلة من قاعدة البيانات إلى data/questions/<الفئة>.json
// الاستخدام: node scripts/questions-export.mjs [فئة ...]
import { mkdirSync, writeFileSync } from "node:fs";
import { db, toFile } from "./questions-lib.mjs";

const only = process.argv.slice(2);
const sb = db();
const rows = [];
for (let from = 0; ; from += 1000) {
  let q = sb
    .from("questions")
    .select("id,category,difficulty,question,answer,wrong1,wrong2,wrong3,hint,image_url,source,reports,created_at")
    .eq("active", true)
    .order("category")
    .order("difficulty")
    .order("created_at")
    .range(from, from + 999);
  if (only.length) q = q.in("category", only);
  const { data, error } = await q;
  if (error) throw error;
  rows.push(...data);
  if (data.length < 1000) break;
}
const by = {};
for (const r of rows) {
  const item = { id: r.id, difficulty: r.difficulty, question: r.question, answer: r.answer, wrong: [r.wrong1, r.wrong2, r.wrong3].filter(Boolean) };
  for (const k of ["hint", "image_url", "source"]) if (r[k]) item[k] = r[k];
  if (r.reports) item.reports = r.reports;
  (by[r.category] ??= []).push(item);
}
mkdirSync("data/questions", { recursive: true });
for (const [cat, items] of Object.entries(by)) writeFileSync(`data/questions/${cat}.json`, toFile(items));
console.log(Object.entries(by).map(([c, v]) => `${c}: ${v.length}`).join("\n"));
