import { ar } from "./room";

/** إعدادات اللعبة اللي يختارها المضيف قبل ما تبدأ */
export type GameOptions = Record<string, number>;

export type OptionDef = {
  key: string;
  label: string;
  hint?: string;
  /** عنوان القسم اللي ينحط تحته الإعداد في صفحة الإعدادات */
  group: OptionGroup;
  def: number;
  choices: { value: number; label: string }[];
};

/** العدد مع المعدود بالعربي: ٢ = المثنى، ٣–١٠ = الجمع، ١١ وفوق = المفرد */
const counted = (n: number, one: string, two: string, few: string) =>
  n === 1
    ? `${one} واحد`
    : n === 2
      ? two
      : n <= 10
        ? `${ar(n)} ${few}`
        : `${ar(n)} ${one}`;
const secs = (...list: number[]) =>
  list.map((v) => ({
    value: v,
    label: v === 60 ? "دقيقة" : counted(v, "ثانية", "ثانيتين", "ثواني"),
  }));
const mins = (...list: number[]) =>
  list.map((m) => ({
    value: m * 60,
    label: m === 1 ? "دقيقة" : m === 2 ? "دقيقتين" : `${ar(m)} دقايق`,
  }));
const nums = (one: string, two: string, few: string, ...list: number[]) =>
  list.map((v) => ({ value: v, label: counted(v, one, two, few) }));

export type OptionGroup = "time" | "length" | "rules";
export const GROUP_TITLES: Record<OptionGroup, string> = {
  time: "⏱️ الوقت",
  length: "🔁 طول اللعبة",
  rules: "📋 القواعد",
};
const onOff = (on = "✅ موجودة", off = "🚫 بدونها") => [
  { value: 1, label: on },
  { value: 0, label: off },
];

export const GAME_OPTIONS: Record<string, OptionDef[]> = {
  fastest: [
    {
      group: "length",
      key: "count",
      label: "كم سؤال؟",
      def: 10,
      choices: nums("سؤال", "سؤالين", "أسئلة", 5, 10, 15, 20, 30, 40, 50),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت السؤال",
      hint: "من بعد ما تطلع الخيارات",
      def: 20,
      choices: secs(10, 15, 20, 30),
    },
  ],
  board: [
    {
      group: "time",
      key: "seconds",
      label: "وقت السؤال الواحد",
      def: 60,
      choices: [...secs(30, 45, 60, 90), { value: 120, label: "دقيقتين" }],
    },
    {
      group: "rules",
      key: "helpers",
      label: "🧰 الوسائل",
      hint: "قبل اللعب كل فريق يختار وسائله من ٩: دبّلها، الحفرة، الدرع، اتصال بصديق…",
      def: 3,
      choices: [
        { value: 0, label: "بدون" },
        { value: 2, label: "٢ لكل فريق" },
        { value: 3, label: "٣ لكل فريق" },
        { value: 4, label: "٤ لكل فريق" },
      ],
    },
    {
      group: "rules",
      key: "steal",
      label: "🦊 السرقة",
      hint: "لو جاوب الفريق اللي مو دوره",
      def: 1,
      choices: [
        { value: 1, label: "نص النقاط" },
        { value: 0, label: "النقاط كاملة" },
      ],
    },
  ],
  outsider: [
    {
      group: "rules",
      key: "outsiders",
      label: "كم واحد برا السالفة؟",
      hint: "اثنين يشتغل لو كنتوا ٦ أو أكثر، وما يعرفون بعض",
      def: 1,
      choices: [
        { value: 1, label: "🕵️ واحد" },
        { value: 2, label: "🕵️🕵️ اثنين" },
      ],
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت الأسئلة قبل التصويت",
      def: 180,
      choices: mins(2, 3, 5),
    },
    {
      group: "length",
      key: "rounds",
      label: "كم جولة؟",
      hint: "كل جولة كلمة جديدة وبرا السالفة جديد، والنقاط تتجمع",
      def: 3,
      choices: [
        { value: 1, label: "جولة وحدة" },
        { value: 3, label: "٣ جولات" },
        { value: 5, label: "٥ جولات" },
      ],
    },
  ],
  taboo: [
    {
      group: "time",
      key: "seconds",
      label: "وقت كل دور",
      def: 60,
      choices: [...secs(45, 60, 90), { value: 120, label: "دقيقتين" }],
    },
    {
      group: "length",
      key: "turns",
      label: "كم دور لكل فريق؟",
      def: 2,
      choices: nums("دور", "دورين", "أدوار", 1, 2, 3, 4),
    },
    {
      group: "rules",
      key: "skips",
      label: "كم مرة تقدر تتخطى بالدور؟",
      def: 3,
      choices: [
        { value: 0, label: "🚫 بدون تخطي" },
        { value: 1, label: "مرة وحدة" },
        { value: 3, label: "٣ مرات" },
        { value: 5, label: "٥ مرات" },
        { value: 99, label: "♾️ مفتوح" },
      ],
    },
  ],
  top10: [
    {
      group: "rules",
      key: "teams",
      label: "كيف تلعبون؟",
      def: 1,
      choices: [
        { value: 1, label: "👥 فريقين" },
        { value: 0, label: "🧍 كل واحد لحاله" },
      ],
    },
    {
      group: "length",
      key: "rounds",
      label: "كم جولة؟",
      def: 3,
      choices: nums("جولة", "جولتين", "جولات", 2, 3, 5),
    },
    {
      group: "rules",
      key: "level",
      label: "مستوى القوائم",
      def: 0,
      choices: [
        { value: 0, label: "🎲 منوّع" },
        { value: 1, label: "🟢 سهل" },
        { value: 2, label: "🟡 متوسط" },
        { value: 3, label: "🔴 صعب" },
      ],
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كل فريق بدوره",
      hint: "العداد ما يرجع من جديد مع كل جواب صح: يكمل لين يخلص، وبعدها يروح الدور للفريق الثاني. «كل واحد لحاله» دايم ١٠ ثواني لكل محاولة",
      def: 45,
      choices: secs(30, 45, 60, 90),
    },
  ],
  codenames: [
    {
      group: "time",
      key: "seconds",
      label: "وقت كل دور",
      hint: "لو خلص الوقت ينتقل الدور للفريق الثاني",
      def: 0,
      choices: [{ value: 0, label: "بدون وقت" }, ...mins(1, 2, 3)],
    },
  ],
  hive: [
    {
      group: "rules",
      key: "size",
      label: "حجم الخلية",
      hint: "الصغيرة أسرع وتخلص بأسئلة أقل",
      def: 5,
      choices: [
        { value: 4, label: "٤×٤ (١٦ حرف)" },
        { value: 5, label: "٥×٥ (٢٥ حرف)" },
      ],
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت الجواب بعد الجرس",
      hint: "لو خلص الوقت، الشاشة أو المقدّم يحكمون",
      def: 0,
      choices: [{ value: 0, label: "بدون وقت" }, ...secs(5, 10, 15, 20)],
    },
  ],
  mafia: [
    {
      group: "time",
      key: "seconds",
      label: "وقت النقاش بالنهار",
      def: 120,
      choices: mins(1, 2, 3, 5),
    },
    {
      group: "rules",
      key: "doctor",
      label: "🩺 الطبيب",
      hint: "يحمي واحد كل ليلة",
      def: 1,
      choices: onOff("✅ موجود", "🚫 بدونه"),
    },
    {
      group: "rules",
      key: "detective",
      label: "🔎 المحقق",
      hint: "يفحص واحد كل ليلة",
      def: 1,
      choices: onOff("✅ موجود", "🚫 بدونه"),
    },
    {
      group: "rules",
      key: "reveal",
      label: "اللي يطلع بالتصويت",
      def: 1,
      choices: [
        { value: 1, label: "👀 ينكشف دوره" },
        { value: 0, label: "🤫 دوره يبقى سر" },
      ],
    },
  ],
  draw: [
    {
      group: "time",
      key: "seconds",
      label: "وقت الرسمة",
      def: 80,
      choices: [...secs(60, 80, 100), { value: 120, label: "دقيقتين" }],
    },
    {
      group: "length",
      key: "rounds",
      label: "كم مرة يرسم كل واحد؟",
      def: 1,
      choices: [
        { value: 1, label: "مرة وحدة" },
        { value: 2, label: "مرتين" },
        { value: 3, label: "٣ مرات" },
      ],
    },
    {
      group: "rules",
      key: "hints",
      label: "💡 تلميح بالحروف",
      hint: "ينكشف حرف بنص الوقت وحرف قرب النهاية",
      def: 1,
      choices: onOff("✅ يشتغل", "🚫 بدون تلميح"),
    },
  ],
  proverb: [
    {
      group: "length",
      key: "count",
      label: "كم مثل؟",
      def: 10,
      choices: nums("مثل", "مثلين", "أمثال", 10, 15, 20),
    },
    {
      group: "time",
      key: "open",
      label: "وقت الجرس",
      hint: "لو خلص ومحد ضغط، الشاشة أو المقدّم يكشفونه",
      def: 20,
      choices: secs(15, 20, 30),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت الجواب بعد الجرس",
      hint: "لو خلص، الشاشة أو المقدّم يحكمون",
      def: 8,
      choices: [{ value: 0, label: "بدون وقت" }, ...secs(5, 8, 10)],
    },
  ],
  whois: [
    {
      group: "length",
      key: "count",
      label: "كم سؤال؟",
      def: 10,
      choices: nums("سؤال", "سؤالين", "أسئلة", 6, 10, 15, 20),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت التصويت",
      def: 20,
      choices: secs(15, 20, 30),
    },
    {
      group: "rules",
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
  guess: [
    {
      group: "rules",
      key: "region",
      label: "أسئلة عن وين؟",
      def: 1,
      choices: [
        { value: 1, label: "🇸🇦 السعودية" },
        { value: 2, label: "🌴 الخليج" },
        { value: 3, label: "🌍 العالم" },
        { value: 0, label: "🎲 منوّع" },
      ],
    },
    {
      group: "rules",
      key: "teams",
      label: "كيف تلعبون؟",
      def: 0,
      choices: [
        { value: 0, label: "🧍 كل واحد لحاله" },
        { value: 1, label: "👥 فريقين" },
      ],
    },
    {
      group: "length",
      key: "count",
      label: "كم سؤال؟",
      def: 8,
      choices: nums("سؤال", "سؤالين", "أسئلة", 5, 8, 10, 15),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت التخمين",
      def: 45,
      choices: secs(30, 45, 60),
    },
  ],
  geo: [
    {
      group: "rules",
      key: "region",
      label: "صور من وين؟",
      def: 1,
      choices: [
        { value: 1, label: "🇸🇦 السعودية" },
        { value: 2, label: "🌴 الخليج" },
        { value: 3, label: "🌍 العالم" },
        { value: 0, label: "🎲 منوّع" },
      ],
    },
    {
      group: "length",
      key: "count",
      label: "كم صورة؟",
      def: 5,
      choices: nums("صورة", "صورتين", "صور", 3, 5, 8),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كل صورة",
      def: 45,
      choices: secs(30, 45, 60),
    },
  ],
  emoji: [
    {
      group: "rules",
      key: "cat",
      label: "وش نوع الألغاز؟",
      def: 0,
      choices: [
        { value: 0, label: "🎲 منوّع" },
        { value: 1, label: "🎬 أفلام وكرتون" },
        { value: 2, label: "📜 أمثال" },
        { value: 3, label: "🌍 دول ومدن" },
        { value: 4, label: "🍽️ أكلات" },
        { value: 5, label: "🎈 أشياء ومناسبات" },
      ],
    },
    {
      group: "length",
      key: "count",
      label: "كم لغز؟",
      def: 10,
      choices: nums("لغز", "لغزين", "ألغاز", 6, 10, 15),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كل لغز",
      hint: "بنص الوقت يطلع أول حرف",
      def: 45,
      choices: secs(30, 45, 60),
    },
  ],
  letters: [
    {
      group: "rules",
      key: "cats",
      label: "الخانات",
      def: 0,
      choices: [
        { value: 0, label: "اسم حيوان نبات جماد بلد" },
        { value: 1, label: "اسم حيوان نبات جماد بلد أكلة" },
        { value: 2, label: "اسم حيوان جماد بلد أكلة مهنة" },
      ],
    },
    {
      group: "length",
      key: "count",
      label: "كم جولة؟",
      def: 5,
      choices: nums("جولة", "جولتين", "جولات", 3, 5, 8),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كل حرف",
      hint: "واللي يخلّص أول يقدر يوقّف الباقين بعد ١٠ ثواني",
      def: 90,
      choices: secs(60, 90, 120),
    },
  ],
  password: [
    {
      group: "rules",
      key: "level",
      label: "صعوبة الكلمات",
      def: 2,
      choices: [
        { value: 1, label: "سهلة 🙂" },
        { value: 2, label: "متوسطة 🤔" },
        { value: 3, label: "صعبة 🔥" },
        { value: 0, label: "مخلوطة 🎲" },
      ],
    },
    {
      group: "length",
      key: "count",
      label: "كم كلمة؟",
      def: 8,
      choices: nums("كلمة", "كلمتين", "كلمات", 6, 8, 10, 12),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كل تلميحة وتخمين",
      def: 30,
      choices: secs(20, 30, 45),
    },
  ],
  trap: [
    {
      group: "length",
      key: "count",
      label: "كم جولة؟",
      def: 8,
      choices: nums("جولة", "جولتين", "جولات", 5, 8, 10, 15),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كتابة الفخ",
      def: 45,
      choices: secs(30, 45, 60, 90),
    },
  ],
  lies: [
    {
      group: "length",
      key: "count",
      label: "كم سؤال؟",
      def: 6,
      choices: nums("سؤال", "سؤالين", "أسئلة", 4, 6, 8, 10),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كتابة الكذبة",
      def: 60,
      choices: secs(45, 60, 90),
    },
  ],
  wave: [
    {
      group: "length",
      key: "cycles",
      label: "كم مرة يلمّح كل واحد؟",
      def: 1,
      choices: [
        { value: 1, label: "مرة" },
        { value: 2, label: "مرتين" },
      ],
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت التخمين",
      def: 30,
      choices: secs(20, 30, 45),
    },
  ],
  uno: [
    {
      group: "length",
      key: "hand",
      label: "كم ورقة مع كل لاعب؟",
      hint: "بداية كل جولة",
      def: 7,
      choices: [
        { value: 5, label: "٥ أوراق" },
        { value: 7, label: "٧ أوراق" },
        { value: 10, label: "١٠ أوراق" },
        { value: 15, label: "١٥ ورقة" },
      ],
    },
    {
      group: "length",
      key: "target",
      label: "متى تخلص اللعبة؟",
      hint: "اللي يخلّص أوراقه ياخذ نقاط أوراق الباقين",
      def: 200,
      choices: [
        { value: 0, label: "جولة وحدة" },
        { value: 100, label: "أول واحد يوصل ١٠٠" },
        { value: 200, label: "أول واحد يوصل ٢٠٠" },
        { value: 300, label: "أول واحد يوصل ٣٠٠" },
      ],
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كل دور",
      hint: "لو خلص الوقت يسحب ورقة والدور يروح",
      def: 20,
      choices: [{ value: 0, label: "بدون وقت" }, ...secs(15, 20, 30)],
    },
    {
      group: "rules",
      key: "stacking",
      label: "تجميع +٢ و+٤ (ترد عليها بمثلها)",
      hint: "تقدر ترد على +٢ بـ+٢ أو +٤، والسحب يتجمّع على اللي بعدك",
      def: 1,
      choices: onOff("✅ مسموح", "🚫 ممنوع"),
    },
    {
      group: "rules",
      key: "drawUntil",
      label: "السحب",
      def: 1,
      choices: [
        { value: 1, label: "اسحب لين تلقى ورقة تنلعب" },
        { value: 0, label: "ورقة وحدة بس" },
      ],
    },
    {
      group: "rules",
      key: "call",
      label: "زر «باقي وحدة!»",
      hint: "لو بقت لك ورقة وحدة وما ضغطته، أي أحد يقفطك وتسحب ورقتين",
      def: 1,
      choices: onOff("✅ موجود", "🚫 بدونه"),
    },
  ],
  funny: [
    {
      group: "length",
      key: "count",
      label: "كم سؤال؟",
      def: 6,
      choices: nums("سؤال", "سؤالين", "أسئلة", 4, 6, 8, 10),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت الكتابة",
      def: 60,
      choices: secs(45, 60, 90),
    },
  ],
  color: [
    {
      group: "rules",
      key: "mode",
      label: "طريقة اللعب",
      hint: "واحد يوصف: واحد بس يشوف اللون بجواله ويوصفه بكلمتين («لون الكمون»)، والباقين يطلّعونه",
      def: 0,
      choices: [
        { value: 0, label: "👀 الكل يشوف ويتذكّر" },
        { value: 1, label: "🗣️ واحد يوصف" },
      ],
    },
    {
      group: "length",
      key: "count",
      label: "كم لون؟",
      def: 5,
      choices: nums("لون", "لونين", "ألوان", 3, 5, 8, 10),
    },
    {
      group: "time",
      key: "show",
      label: "مدة عرض اللون",
      hint: "أقل = أصعب",
      def: 5,
      choices: secs(3, 5, 8),
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت الاختيار",
      def: 30,
      choices: secs(20, 30, 45),
    },
  ],
  baloot: [
    {
      group: "length",
      key: "target",
      label: "اللعبة تخلص على كم؟",
      def: 152,
      choices: [
        { value: 100, label: "١٠٠" },
        { value: 152, label: "١٥٢ (الصكّة)" },
        { value: 200, label: "٢٠٠" },
      ],
    },
    {
      group: "time",
      key: "seconds",
      label: "وقت كل دور",
      hint: "لو خلص الوقت، دلّول يلعب بداله",
      def: 30,
      choices: [{ value: 0, label: "بدون وقت" }, ...secs(20, 30, 45)],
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
    defs.map((d) => [
      d.key,
      d.choices.some((c) => c.value === saved[d.key]) ? saved[d.key] : d.def,
    ]),
  );
}

export function saveOptions(kind: string, opts: GameOptions) {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    localStorage.setItem(KEY, JSON.stringify({ ...all, [kind]: opts }));
  } catch {}
}

/** قيمة إعداد، وإذا ما انحددت ترجع الافتراضية */
export function opt(
  kind: string,
  opts: GameOptions | undefined,
  key: string,
): number {
  const v = opts?.[key];
  if (typeof v === "number") return v;
  return GAME_OPTIONS[kind]?.find((d) => d.key === key)?.def ?? 0;
}
