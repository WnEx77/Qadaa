// يطبّق تعديلات مراجعة فئة من reviews/<الفئة>.json على قاعدة البيانات
// الاستخدام: node scripts/questions-apply.mjs <فئة> [--yes]
//   بدون --yes يعرض التعديلات بس (تجربة)، ومع --yes يطبّقها
// ما يطبّق إلا البنود اللي فيها "approved": true
import { readFileSync } from "node:fs";
import { db } from "./questions-lib.mjs";

const [cat, flag] = process.argv.slice(2);
if (!cat) {
  console.error("اكتب الفئة: node scripts/questions-apply.mjs football [--yes]");
  process.exit(1);
}
const review = JSON.parse(readFileSync(`reviews/${cat}.json`, "utf8"));
const FIELDS = ["difficulty", "category", "question", "answer", "wrong1", "wrong2", "wrong3", "hint", "active"];
const todo = review.findings.filter((f) => f.approved === true && f.change && Object.keys(f.change).length);
if (!todo.length) {
  console.log('ما فيه بنود معتمدة. حط "approved": true على اللي تبيه.');
  process.exit(0);
}
const sb = db();
for (const f of todo) {
  const patch = Object.fromEntries(Object.entries(f.change).filter(([k]) => FIELDS.includes(k)));
  if (patch.difficulty !== undefined && ![1, 2, 3].includes(patch.difficulty)) throw new Error(`صعوبة غلط في ${f.id}`);
  console.log(`${f.id}  ${f.type}  ${JSON.stringify(patch)}`);
  if (flag !== "--yes") continue;
  const { error, count } = await sb.from("questions").update(patch, { count: "exact" }).eq("id", f.id).eq("category", cat);
  if (error) throw error;
  if (count !== 1) console.warn(`  ⚠️ ما لقيت السؤال ${f.id} في ${cat}`);
}
console.log(flag === "--yes" ? `✅ طبّقت ${todo.length} تعديل` : `(تجربة) ${todo.length} تعديل. أضف --yes عشان تطبّقها`);
