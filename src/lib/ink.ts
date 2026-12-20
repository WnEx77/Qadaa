/**
 * خطوط «ارسمها»: الجوال يرسل أوامر صغيرة، والشاشة تبني منها الرسمة.
 * الإحداثيات من ٠ إلى ١٠٠٠ بالعرض و٠ إلى ٧٥٠ بالطول (نسبة ٤:٣)، عشان تطلع نفسها بأي حجم شاشة.
 */

export const INK_W = 1000;
export const INK_H = 750;

export type Stroke = { id: string; c: string; w: number; pts: number[] };

/** s = خط جديد، a = نقاط زيادة لخط، u = تراجع، c = مسح الكل */
export type InkOp =
  | ["s", string, string, number, ...number[]]
  | ["a", string, ...number[]]
  | ["u"]
  | ["c"];

export const INK_COLORS = ["#3B2418", "#D62839", "#3FA34D", "#2D7FD3", "#FFC93C", "#8C5A32", "#FF8FB1", "#FFFFFF"];
export const INK_SIZES = [6, 14, 30];

export function applyOps(list: Stroke[], ops: InkOp[]): Stroke[] {
  let out = list;
  for (const op of ops) {
    if (op[0] === "c") out = [];
    else if (op[0] === "u") out = out.slice(0, -1);
    else if (op[0] === "s") {
      const [, id, c, w, ...pts] = op;
      if (!out.some((s) => s.id === id)) out = [...out, { id, c, w, pts }];
    } else if (op[0] === "a") {
      const [, id, ...pts] = op;
      out = out.map((s) => (s.id === id ? { ...s, pts: [...s.pts, ...pts] } : s));
    }
  }
  return out;
}

/** يرسم كل الخطوط على اللوحة (حجمها الداخلي أي شي بنسبة ٤:٣) */
export function paint(canvas: HTMLCanvasElement, strokes: Stroke[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const k = canvas.width / INK_W;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of strokes) {
    const p = s.pts;
    if (p.length < 2) continue;
    ctx.strokeStyle = s.c;
    ctx.fillStyle = s.c;
    ctx.lineWidth = s.w * k;
    if (p.length === 2) {
      ctx.beginPath();
      ctx.arc(p[0] * k, p[1] * k, (s.w * k) / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(p[0] * k, p[1] * k);
    // منحنيات ناعمة بين النقاط
    for (let i = 2; i < p.length - 2; i += 2) {
      const mx = ((p[i] + p[i + 2]) / 2) * k;
      const my = ((p[i + 1] + p[i + 3]) / 2) * k;
      ctx.quadraticCurveTo(p[i] * k, p[i + 1] * k, mx, my);
    }
    ctx.lineTo(p[p.length - 2] * k, p[p.length - 1] * k);
    ctx.stroke();
  }
}

/** يحوّل الرسمة كاملة لأوامر، عشان نرسلها للشاشة لو تحدّثت */
export function fullOps(strokes: Stroke[]): InkOp[] {
  return [["c"], ...strokes.map((s) => ["s", s.id, s.c, s.w, ...s.pts] as InkOp)];
}
