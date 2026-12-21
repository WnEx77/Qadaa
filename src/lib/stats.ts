/** نتيجة سؤال: كم واحد جاوبه، وكم واحد جابه صح */
export type AnswerStat = { id: string; answers: number; correct: number };

/** يرسل إحصائيات الأجوبة للوحة الإدارة. لو فشل ما يهم، اللعبة تكمل عادي */
export function recordAnswers(rows: AnswerStat[]) {
  const clean = rows.filter((r) => r.id && r.answers > 0);
  if (!clean.length) return;
  for (let i = 0; i < clean.length; i += 40) {
    void fetch("/api/stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows: clean.slice(i, i + 40) }),
      keepalive: true,
    }).catch(() => {});
  }
}
