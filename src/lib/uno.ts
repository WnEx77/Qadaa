/**
 * أونو قعدة: منطق الأوراق والقوانين (بدون واجهة).
 * الأوراق: ٤ ألوان × (٠ مرة، ١–٩ مرتين، ممنوع/عكس/+٢ مرتين) + ٤ ملوّنة + ٤ (+٤) = ١٠٨ ورقة.
 */

export type UnoColor = "r" | "y" | "g" | "b";
export type UnoKind = "num" | "skip" | "rev" | "draw2" | "wild" | "wild4";
export type UnoCard = { id: string; kind: UnoKind; color: UnoColor | null; n: number | null };

export const UNO_COLORS: UnoColor[] = ["r", "y", "g", "b"];
export const COLOR_NAMES: Record<UnoColor, string> = { r: "أحمر", y: "أصفر", g: "أخضر", b: "أزرق" };
export const COLOR_HEX: Record<UnoColor, string> = { r: "#D62839", y: "#F5B70A", g: "#3FA34D", b: "#2B6CB0" };
export const COLOR_DOT: Record<UnoColor, string> = { r: "🟥", y: "🟨", g: "🟩", b: "🟦" };

export function makeDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let i = 0;
  const add = (kind: UnoKind, color: UnoColor | null, n: number | null) => deck.push({ id: `c${i++}`, kind, color, n });
  for (const c of UNO_COLORS) {
    add("num", c, 0);
    for (let n = 1; n <= 9; n++) {
      add("num", c, n);
      add("num", c, n);
    }
    for (const k of ["skip", "rev", "draw2"] as const) {
      add(k, c, null);
      add(k, c, null);
    }
  }
  for (let k = 0; k < 4; k++) {
    add("wild", null, null);
    add("wild4", null, null);
  }
  return deck;
}

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** هل الورقة تنلعب فوق الورقة اللي على الكومة؟ */
export function canPlay(card: UnoCard, top: UnoCard, color: UnoColor, pending: number, stacking: boolean): boolean {
  if (pending > 0) {
    // عليه سحب: يقدر يرد بس لو التكديس شغّال
    if (!stacking) return false;
    if (card.kind === "wild4") return true;
    return card.kind === "draw2" && top.kind === "draw2";
  }
  if (card.kind === "wild" || card.kind === "wild4") return true;
  if (card.color === color) return true;
  if (card.kind === "num") return top.kind === "num" && top.n === card.n;
  return card.kind === top.kind;
}

/** نقاط الورقة اللي تبقى بيد الخسران: الرقم بقيمته، الحركة ٢٠، الملوّنة ٥٠ */
export function cardPoints(c: UnoCard): number {
  if (c.kind === "num") return c.n ?? 0;
  if (c.kind === "wild" || c.kind === "wild4") return 50;
  return 20;
}

/** نص الورقة للعرض المختصر */
export function cardLabel(c: UnoCard): string {
  const ar = (n: number) => n.toLocaleString("ar-SA");
  const col = c.color ? ` ${COLOR_NAMES[c.color]}` : "";
  switch (c.kind) {
    case "num":
      return `${ar(c.n ?? 0)}${col}`;
    case "skip":
      return `ممنوع${col}`;
    case "rev":
      return `عكس${col}`;
    case "draw2":
      return `+٢${col}`;
    case "wild":
      return "ملوّنة";
    case "wild4":
      return "+٤ ملوّنة";
  }
}

/** ترتيب اليد في الجوال: حسب اللون ثم النوع ثم الرقم */
export function sortHand(hand: UnoCard[]): UnoCard[] {
  const ci = (c: UnoCard) => (c.color ? UNO_COLORS.indexOf(c.color) : 9);
  const ki = (c: UnoCard) => ["num", "skip", "rev", "draw2", "wild", "wild4"].indexOf(c.kind);
  return [...hand].sort((a, b) => ci(a) - ci(b) || ki(a) - ki(b) || (a.n ?? 0) - (b.n ?? 0));
}

/** دلّول (لـ١ ضد ١): يختار ورقة يلعبها، أو null = يسحب */
export function botPick(
  hand: UnoCard[],
  top: UnoCard,
  color: UnoColor,
  pending: number,
  stacking: boolean,
  level: 1 | 2 | 3,
  oppCount: number,
): { card: UnoCard; color: UnoColor | null } | null {
  const ok = hand.filter((c) => canPlay(c, top, color, pending, stacking));
  if (!ok.length) return null;
  // السهل أحياناً ينسى إنه يقدر يلعب
  if (level === 1 && Math.random() < 0.2 && pending === 0) return null;
  const score = (c: UnoCard) => {
    let s = 0;
    if (c.kind === "num") s += 10 + (c.n ?? 0);
    if (c.kind === "skip" || c.kind === "rev") s += level >= 2 && oppCount <= 2 ? 40 : 20;
    if (c.kind === "draw2") s += level >= 2 && oppCount <= 3 ? 45 : 22;
    // الملوّنة يخليها للأخير (إلا الصعب لو الخصم قرّب يخلّص)
    if (c.kind === "wild") s += 2;
    if (c.kind === "wild4") s += level === 3 && oppCount <= 2 ? 60 : 1;
    // يحب يتخلّص من اللون اللي عنده منه أكثر
    if (c.color) s += hand.filter((h) => h.color === c.color).length * (level === 3 ? 3 : 1);
    return s + Math.random() * (level === 1 ? 30 : level === 2 ? 8 : 2);
  };
  const card = [...ok].sort((a, b) => score(b) - score(a))[0];
  let pick: UnoColor | null = null;
  if (card.kind === "wild" || card.kind === "wild4") {
    const counts = UNO_COLORS.map((c) => [c, hand.filter((h) => h.id !== card.id && h.color === c).length] as const);
    pick = level === 1 ? UNO_COLORS[Math.floor(Math.random() * 4)] : [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }
  return { card, color: pick };
}
