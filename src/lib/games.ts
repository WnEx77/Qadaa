export type Game = {
  slug: string;
  name: string;
  emoji: string;
  /** اسم رسمة دلّول في Scenes */
  scene: string;
  description: string;
  players: string;
  bg: string;
  text?: string;
  tilt: string;
};

/** ألعاب الإطلاق. كل لعبة جديدة تنضاف هنا وتاخذ صفحتها الخاصة. */
export const games: Game[] = [
  {
    slug: "challenge-board",
    scene: "board",
    name: "لوحة التحدي",
    emoji: "🎯",
    description: "٦ فئات تختارونها، وكل سؤال بنقاطه. دبّلها، أو احظر الفريق الثاني.",
    players: "👥 فريقين",
    bg: "bg-saffron",
    tilt: "-rotate-[1.5deg]",
  },
  {
    slug: "fastest",
    scene: "fastest",
    name: "الأسرع يكسب",
    emoji: "⚡",
    description: "السؤال على الشاشة والخيارات على جوالك. الصح الأسرع ياخذ أكثر.",
    players: "👥 +٢",
    bg: "bg-mint",
    tilt: "rotate-1",
  },
  {
    slug: "outsider",
    scene: "outsider",
    name: "برا السالفة",
    emoji: "🕵️",
    description: "الكل يعرف الكلمة إلا واحد. تناقشوا، صوّتوا، واكشفوه.",
    players: "👥 +٣",
    bg: "bg-white",
    tilt: "-rotate-[0.5deg]",
  },
  {
    slug: "top10",
    scene: "top10",
    name: "توب ١٠",
    emoji: "🔟",
    description: "خمّنوا القائمة كاملة. كل ما كانت الإجابة أصعب، نقاطها أكثر.",
    players: "👥 فرق أو فردي",
    bg: "bg-rose",
    tilt: "rotate-[1.5deg]",
  },
  {
    slug: "no-word",
    scene: "no-word",
    name: "ولا كلمة",
    emoji: "🤐",
    description: "وصّف لفريقك بدون الكلمات الممنوعة، قبل ما يخلص الوقت.",
    players: "👥 فريقين",
    bg: "bg-white",
    tilt: "-rotate-1",
  },
  {
    slug: "codenames",
    scene: "codenames",
    name: "تلميحة",
    emoji: "💡",
    description: "٢٥ كلمة على الشاشة. الجاسوس يشوف الألوان بجواله ويلمّح لفريقه.",
    players: "👥 فريقين – ٤ أو أكثر",
    bg: "bg-sand",
    tilt: "-rotate-1",
  },
  {
    slug: "hive",
    scene: "hive",
    name: "وصّلها",
    emoji: "🐝",
    description: "خلية حروف وسؤال لكل حرف. اضغط الجرس، جاوب، ووصّل طرفي الخلية قبلهم.",
    players: "👥 فريقين",
    bg: "bg-saffron",
    tilt: "rotate-1",
  },
  {
    slug: "mafia",
    scene: "mafia",
    name: "المافيا",
    emoji: "🎭",
    description: "أدوار سرية بالجوالات. بالليل المافيا تختار، وبالنهار الكل يتناقش ويصوّت.",
    players: "🧍 ٤ أو أكثر",
    bg: "bg-mint",
    tilt: "-rotate-[0.5deg]",
  },
  {
    slug: "draw",
    scene: "draw",
    name: "ارسمها",
    emoji: "🎨",
    description: "واحد يرسم بجواله والرسمة تطلع على التلفزيون، والباقين يتسابقون يخمّنون.",
    players: "🧍 ٣ أو أكثر",
    bg: "bg-rose",
    tilt: "rotate-1",
  },
  {
    slug: "whois",
    scene: "whois",
    name: "مين فينا؟",
    emoji: "👀",
    description: "«مين أكثر واحد يتأخر؟» الكل يصوّت بجواله، واللي ياخذ أكثر أصوات ياخذ اللقب.",
    players: "🧍 ٣ أو أكثر",
    bg: "bg-sand",
    tilt: "-rotate-1",
  },
  {
    slug: "guess",
    scene: "guess",
    name: "خمّنها",
    emoji: "🔢",
    description: "أسئلة جوابها رقم: كم برقر انباع؟ كم طول البرج؟ كل واحد يخمّن بجواله، والأقرب للرقم ياخذ أكثر. عن السعودية والخليج والعالم.",
    players: "🧍 لحاله أو 👥 فريقين",
    bg: "bg-saffron",
    tilt: "-rotate-1",
  },
  {
    slug: "geo",
    scene: "geo",
    name: "وين الصورة؟",
    emoji: "📍",
    description: "صورة مكان على التلفزيون، من السعودية أو الخليج أو العالم، وكل واحد يحط دبوس على الخريطة بجواله. الأقرب ياخذ أكثر.",
    players: "🧍 ٢ أو أكثر",
    bg: "bg-sand",
    tilt: "rotate-1",
  },
  {
    slug: "color",
    scene: "color",
    name: "تذكّر اللون",
    emoji: "🌈",
    description: "لون يطلع على التلفزيون ثواني ويختفي، وكل واحد يحاول يطلّع نفس الدرجة بجواله. الأقرب ياخذ أكثر.",
    players: "🧍 ٢ أو أكثر",
    bg: "bg-mint",
    tilt: "-rotate-1",
  },
  {
    slug: "proverb",
    scene: "proverb",
    name: "كمّل المثل",
    emoji: "📜",
    description: "بداية المثل على الشاشة، وأسرع واحد يضغط الجرس يكمّله. والمثل يختفي أول ما أحد يضغط!",
    players: "🧍 ٢ أو أكثر",
    bg: "bg-saffron",
    tilt: "rotate-1",
  },
  {
    slug: "emoji",
    scene: "emoji",
    name: "إيموجي",
    emoji: "😎",
    description: "فيلم أو مثل أو مدينة مكتوبة بالإيموجي. اكتب الجواب بجوالك، وأسرع واحد يحلها ياخذ أكثر.",
    players: "🧍 ٢ أو أكثر",
    bg: "bg-rose",
    tilt: "rotate-1",
  },
  {
    slug: "letters",
    scene: "letters",
    name: "اسم حيوان جماد",
    emoji: "✍️",
    description: "اللعبة اللي لعبناها بالورقة والقلم، بس بالجوال: حرف، وخانات، واللي يخلّص أول يوقّف الكل.",
    players: "🧍 ٢ أو أكثر",
    bg: "bg-saffron",
    tilt: "-rotate-1",
  },
  {
    slug: "lies",
    scene: "lies",
    name: "كذبة ولا حقيقة",
    emoji: "🤥",
    description: "معلومة غريبة ناقصة: كل واحد يألّف جواب كذب يقنع فيه الباقين، وبعدين الكل يدوّر الحقيقة بين الكذبات.",
    players: "🧍 ٣ أو أكثر",
    bg: "bg-mint",
    tilt: "rotate-1",
  },
  {
    slug: "wave",
    scene: "wave",
    name: "على نفس الموجة",
    emoji: "📡",
    description: "مقياس بين طرفين مثل «بارد ←→ حار». واحد يشوف الهدف ويلمّح بكلمة، والباقين يخمّنون وين بالضبط. تعرف مين يفكر مثلك!",
    players: "🧍 ٣ أو أكثر",
    bg: "bg-sand",
    tilt: "-rotate-1",
  },
  {
    slug: "daily",
    scene: "daily",
    name: "تحدي اليوم",
    emoji: "📅",
    description: "١٠ أسئلة جديدة كل يوم، نفسها للكل. شارك نتيجتك في القروب.",
    players: "🧍 لحالك",
    bg: "bg-coffee",
    text: "text-paper",
    tilt: "rotate-1",
  },
];

/** إيميل الدعم والتواصل */
export const SUPPORT_EMAIL = "support@qaada.app";

/** رابط صفحة الدعم: يتغير من متغير البيئة NEXT_PUBLIC_SUPPORT_URL */
export const SUPPORT_URL =
  process.env.NEXT_PUBLIC_SUPPORT_URL || "https://buymeacoffee.com/WnEx77";
