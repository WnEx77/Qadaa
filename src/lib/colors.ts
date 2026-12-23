/** تذكّر اللون: اللون بصيغة HSB (درجة ٠–٣٦٠، تشبّع ٠–١٠٠، سطوع ٠–١٠٠) */
export type Hsb = { h: number; s: number; b: number };

export function hsbToRgb({ h, s, b }: Hsb): [number, number, number] {
  const S = s / 100;
  const V = b / 100;
  const k = (n: number) => (n + h / 60) % 6;
  const f = (n: number) => V - V * S * Math.max(0, Math.min(k(n), 4 - k(n), 1));
  return [f(5), f(3), f(1)].map((x) => Math.round(x * 255)) as [number, number, number];
}

export const css = (c: Hsb) => {
  const [r, g, b] = hsbToRgb(c);
  return `rgb(${r}, ${g}, ${b})`;
};

/** لون الكلام فوق اللون: أبيض على الغامق وبني على الفاتح */
export function textOn(c: Hsb) {
  const [r, g, b] = hsbToRgb(c);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#3b2418" : "#ffffff";
}

function rgbToLab([r, g, b]: [number, number, number]): [number, number, number] {
  const lin = (v: number) => {
    const x = v / 255;
    return x > 0.04045 ? ((x + 0.055) / 1.055) ** 2.4 : x / 12.92;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}

/** الفرق بين لونين كما تشوفه العين (CIE76 ΔE) */
export function deltaE(a: Hsb, b: Hsb) {
  const [l1, a1, b1] = rgbToLab(hsbToRgb(a));
  const [l2, a2, b2] = rgbToLab(hsbToRgb(b));
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** النقاط من ١٠ برقم عشري واحد: نفس اللون = ١٠، وتنزل كل ما بعد */
export function colorScore(target: Hsb, guess: Hsb) {
  return Math.round(10 * Math.exp(-deltaE(target, guess) / 35) * 10) / 10;
}

/** لون عشوائي واضح: بدون ألوان باهتة مرة أو غامقة مرة */
export function randomColor(): Hsb {
  return {
    h: Math.floor(Math.random() * 360),
    s: 35 + Math.floor(Math.random() * 61),
    b: 35 + Math.floor(Math.random() * 61),
  };
}

/** نقرّب المجموع عشان ما تطلع أرقام مثل ٢٣٫٩٩٩٩ */
export const round1 = (n: number) => Math.round(n * 10) / 10;

/** وصف قصير لقرب الجواب */
export function verdict(points: number) {
  if (points >= 9.5) return "نفسه بالضبط! 🤯";
  if (points >= 8) return "قريب مرة 🔥";
  if (points >= 6) return "قريب 👌";
  if (points >= 3) return "بعيد شوي 😅";
  return "ولا له علاقة 😂";
}

/**
 * معايرة شاشة التلفزيون: شاشات التلفزيون تطلّع الألوان أفتح أو أغمق أو مايلة عن الجوالات.
 * نعدّل اللون قبل ما يطلع على التلفزيون عشان يبان نفس اللي بالجوال.
 * hue: إزاحة الدرجة، sat و bri: نسبة التشبّع والسطوع (١ = بدون تغيير)
 */
export type Calibration = { hue: number; sat: number; bri: number };
export const NO_CALIBRATION: Calibration = { hue: 0, sat: 1, bri: 1 };
/** ألوان المطابقة: أحمر وأخضر وأزرق متوسطة، تطلع بالجوال وبالتلفزيون جنب بعض */
export const CALIBRATION_REFS: Hsb[] = [
  { h: 8, s: 72, b: 86 },
  { h: 135, s: 55, b: 62 },
  { h: 215, s: 62, b: 78 },
];

export function calibrate(c: Hsb, k: Calibration): Hsb {
  return {
    h: (((c.h + k.hue) % 360) + 360) % 360,
    s: Math.min(100, Math.max(0, c.s * k.sat)),
    b: Math.min(100, Math.max(0, c.b * k.bri)),
  };
}

export function cleanCalibration(v: unknown): Calibration | null {
  const o = v as Partial<Calibration> | null;
  if (!o || typeof o !== "object") return null;
  const n = (x: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(x)) ? Math.min(hi, Math.max(lo, Number(x))) : d);
  return { hue: n(o.hue, -40, 40, 0), sat: n(o.sat, 0.4, 1.8, 1), bri: n(o.bri, 0.4, 1.8, 1) };
}

/** أسماء الألوان الأساسية: «واحد يوصف» لازم يوصف بدونها */
const COLOR_WORDS = [
  "احمر", "حمرا", "ازرق", "زرقا", "اخضر", "خضرا", "اصفر", "صفرا", "برتقالي", "بنفسجي", "وردي", "زهري",
  "بني", "رمادي", "رصاصي", "اسود", "سودا", "ابيض", "بيضا", "سماوي", "كحلي", "فوشي", "ليلكي", "تركواز",
  "بيج", "ذهبي", "فضي", "عنابي", "خمري", "زيتي", "نيلي", "موف", "ارجواني", "لون",
];
const normColor = (s: string) =>
  s.replace(/[أإآ]/g, "ا").replace(/[ءئؤ]/g, "").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[\u064B-\u065F]/g, "");
/** يرجّع اسم اللون اللي انكتب بالوصف (أو null) */
export function colorWordIn(text: string) {
  const words = normColor(text)
    .split(/[\s،,.!؟?«»"']+/)
    .map((w) => (w.startsWith("ال") && w.length > 3 ? w.slice(2) : w));
  for (const w of words) if (COLOR_WORDS.some((c) => w === c || (w.startsWith(c) && w.length <= c.length + 2))) return w;
  return null;
}
