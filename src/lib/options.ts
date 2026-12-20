import { ar } from "./room";

/** إعدادات اللعبة اللي يختارها المضيف قبل ما تبدأ */
export type GameOptions = Record<string, number>;

export type OptionDef = {
  key: string;
  label: string;
  hint?: string;
  def: number;
  choices: { value: number; label: string }[];
};

/** العدد مع المعدود بالعربي: ٢ = المثنى، ٣–١٠ = الجمع، ١١ وفوق = المفرد */
const counted = (n: number, one: string, two: string, few: string) =>
  n === 1 ? `${one} واحد` : n === 2 ? two : n <= 10 ? `${ar(n)} ${few}` : `${ar(n)} ${one}`;
const secs = (...list: number[]) =>
  list.map((v) => ({ value: v, label: v === 60 ? "دقيقة" : counted(v, "ثانية", "ثانيتين", "ثواني") }));
const mins = (...list: number[]) =>
  list.map((m) => ({ value: m * 60, label: m === 1 ? "دقيقة" : m === 2 ? "دقيقتين" : `${ar(m)} دقايق` }));
const nums = (one: string, two: string, few: string, ...list: number[]) =>
  list.map((v) => ({ value: v, label: counted(v, one, two, few) }));

export const GAME_OPTIONS: Record<string, OptionDef[]> = {
  fastest: [
    { key: "count", label: "كم سؤال؟", def: 10, choices: nums("سؤال", "سؤالين", "أسئلة", 5, 10, 15, 20) },
    { key: "seconds", label: "وقت السؤال", hint: "من بعد ما تطلع الخيارات", def: 20, choices: secs(10, 15, 20, 30) },
  ],
  board: [
    { key: "seconds", label: "وقت السؤال الواحد", def: 60, choices: [...secs(30, 45, 60, 90), { value: 120, label: "دقيقتين" }] },
  ],
  outsider: [{ key: "seconds", label: "وقت الأسئلة قبل التصويت", def: 180, choices: mins(2, 3, 5) }],
  taboo: [
    { key: "seconds", label: "وقت كل دور", def: 60, choices: [...secs(45, 60, 90), { value: 120, label: "دقيقتين" }] },
    { key: "turns", label: "كم دور لكل فريق؟", def: 2, choices: nums("دور", "دورين", "أدوار", 1, 2, 3, 4) },
  ],
  top10: [
    { key: "rounds", label: "كم جولة؟", def: 3, choices: nums("جولة", "جولتين", "جولات", 2, 3, 5) },
    { key: "seconds", label: "وقت كل دور", def: 30, choices: secs(20, 30, 45, 60) },
  ],
  codenames: [
    {
      key: "seconds",
      label: "وقت كل دور",
      hint: "لو خلص الوقت ينتقل الدور للفريق الثاني",
      def: 0,
      choices: [{ value: 0, label: "بدون وقت" }, ...mins(1, 2, 3)],
    },
  ],
  hive: [
    {
      key: "seconds",
      label: "وقت الجواب بعد الجرس",
      hint: "لو خلص الوقت تنحسب غلط والفرصة للفريق الثاني",
      def: 0,
      choices: [{ value: 0, label: "بدون وقت" }, ...secs(5, 10, 15, 20)],
    },
  ],
  mafia: [{ key: "seconds", label: "وقت النقاش بالنهار", def: 120, choices: mins(1, 2, 3, 5) }],
  draw: [
    { key: "seconds", label: "وقت الرسمة", def: 80, choices: [...secs(60, 80, 100), { value: 120, label: "دقيقتين" }] },
    { key: "rounds", label: "كم مرة يرسم كل واحد؟", def: 1, choices: [{ value: 1, label: "مرة وحدة" }, { value: 2, label: "مرتين" }, { value: 3, label: "٣ مرات" }] },
  ],
  proverb: [
    { key: "count", label: "كم مثل؟", def: 10, choices: nums("مثل", "مثلين", "أمثال", 10, 15, 20) },
    { key: "open", label: "وقت الجرس", hint: "لو محد ضغط ينكشف المثل", def: 20, choices: secs(15, 20, 30) },
    {
      key: "seconds",
      label: "وقت الجواب بعد الجرس",
      hint: "لو خلص تنحسب غلط",
      def: 8,
      choices: [{ value: 0, label: "بدون وقت" }, ...secs(5, 8, 10)],
    },
  ],
  whois: [
    { key: "count", label: "كم سؤال؟", def: 10, choices: nums("سؤال", "سؤالين", "أسئلة", 6, 10, 15, 20) },
    { key: "seconds", label: "وقت التصويت", def: 20, choices: secs(15, 20, 30) },
    {
      key: "open",
      label: "الأصوات",
      hint: "مكشوفة = يطلع مين صوّت لمين",
      def: 0,
      choices: [
        { value: 0, label: "🤫 سرية" },
        { value: 1, label: "👀 مكشوفة" },
      ],
    },
  ],
};

const KEY = "qadaa-options";

/** آخر إعدادات انلعبت فيها كل لعبة على هالجهاز */
export function loadOptions(kind: string): GameOptions {
  const defs = GAME_OPTIONS[kind] ?? [];
  let saved: GameOptions = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}")[kind] ?? {};
  } catch {}
  return Object.fromEntries(
    defs.map((d) => [d.key, d.choices.some((c) => c.value === saved[d.key]) ? saved[d.key] : d.def]),
  );
}

export function saveOptions(kind: string, opts: GameOptions) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    localStorage.setItem(KEY, JSON.stringify({ ...all, [kind]: opts }));
  } catch {}
}

/** قيمة إعداد، وإذا ما انحددت ترجع الافتراضية */
export function opt(kind: string, opts: GameOptions | undefined, key: string): number {
  const v = opts?.[key];
  if (typeof v === "number") return v;
  return GAME_OPTIONS[kind]?.find((d) => d.key === key)?.def ?? 0;
}
