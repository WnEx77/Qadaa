"use client";

import { NightStrip } from "./NightHost";
import type { NightSummary } from "@/lib/night";
import { countAr, PLAYERS } from "@/lib/room";
import { toast } from "@/components/Dialogs";
import { ask } from "@/components/Dialogs";
import { useEffect, useState } from "react";
import { CHOICES_ONLY, type Category, fetchCategories } from "@/lib/questions";
import { DEFAULT_TEAMS, type PlayerMeta, ar } from "@/lib/room";
import { resetSeen, seenCount } from "@/lib/seen";
import { OUTSIDER_CATEGORIES } from "@/lib/words";
import { groupCategories } from "@/lib/category-groups";
import {
  GAME_OPTIONS,
  GROUP_TITLES,
  type GameOptions,
  type OptionGroup,
  loadOptions,
  saveOptions,
} from "@/lib/options";
import Scene from "@/components/Scenes";
import { useAccount } from "@/components/SignInGate";
import SiteBanner from "@/components/SiteBanner";
import { BADGES, type Badge, type Banner, sortGames } from "@/lib/game-meta";
import HostShell from "./HostShell";

export type GameChoice = (
  | { kind: "fastest"; category: Category | null } // null = منوّع
  | { kind: "board"; categories: Category[] }
  | { kind: "outsider"; categoryId: string | null }
  | { kind: "taboo" }
  | { kind: "top10" }
  | { kind: "codenames" }
  | { kind: "hive" }
  | { kind: "mafia" }
  | { kind: "draw" }
  | { kind: "whois" }
  | { kind: "proverb" }
  | { kind: "color" }
  | { kind: "geo" }
  | { kind: "guess" }
  | { kind: "emoji" }
  | { kind: "letters" }
  | { kind: "lies" }
  | { kind: "wave" }
  | { kind: "funny" }
  | { kind: "uno" }
  | { kind: "baloot" }
  | { kind: "trap" }
  | { kind: "password" }
) & { options?: GameOptions };

type Mode = "fastest" | "board" | "outsider";

const GAMES: {
  kind: GameChoice["kind"];
  scene: string;
  title: string;
  desc: string;
  who: string;
  min: number;
  bg: string;
  mode?: Mode;
  /** تنلعب من الشاشة بس (بدون جوالات) */
  screen?: boolean;
}[] = [
  {
    kind: "fastest",
    scene: "fastest",
    title: "الأسرع يكسب",
    desc: "أسئلة والخيارات على جوالاتكم. الصح الأسرع ياخذ أكثر.",
    who: "🧍 كل واحد لحاله",
    min: 1,
    bg: "bg-mint",
    mode: "fastest",
  },
  {
    kind: "board",
    scene: "board",
    title: "لوحة التحدي",
    desc: "٤ أو ٦ فئات × ٦ أسئلة، وكل فريق يختار بدوره. وقبل اللعب كل فريق يختار وسائله من ٩: دبّلها، الحفرة، الدرع، اتصال بصديق…",
    who: "👥 فريقين",
    min: 2,
    bg: "bg-saffron",
    mode: "board",
    screen: true,
  },
  {
    kind: "outsider",
    scene: "outsider",
    title: "برا السالفة",
    desc: "الكل يعرف الكلمة إلا واحد. اسألوا بعض وصوّتوا واكشفوه.",
    who: "🧍 كل واحد لحاله",
    min: 3,
    bg: "bg-white",
    mode: "outsider",
  },
  {
    kind: "taboo",
    scene: "no-word",
    title: "ولا كلمة",
    desc: "وصّف الكلمة لفريقك بدون الكلمات الممنوعة، والفريق الثاني يراقب.",
    who: "👥 فريقين",
    min: 2,
    bg: "bg-rose",
  },
  {
    kind: "top10",
    scene: "top10",
    title: "توب ١٠",
    desc: "قائمة على الشاشة، وكل واحد أو فريق يجاوب بدوره لين يغلط ٣ مرات. الأصعب نقاطه أكثر.",
    who: "🧍 لحالك أو 👥 فريقين",
    min: 2,
    bg: "bg-sand",
    screen: true,
  },
  {
    kind: "codenames",
    scene: "codenames",
    title: "تلميحة",
    desc: "٢٥ كلمة. الجاسوس يشوف الألوان بجواله ويلمّح، وفريقه يختار.",
    who: "👥 فريقين – ٢ بكل فريق",
    min: 4,
    bg: "bg-white",
  },
  {
    kind: "hive",
    scene: "hive",
    title: "وصّلها",
    desc: "خلية حروف. جاوب السؤال وخذ الحرف، وأول فريق يوصّل طرفيه يفوز.",
    who: "👥 فريقين – جرس بالجوال",
    min: 2,
    bg: "bg-saffron",
  },
  {
    kind: "mafia",
    scene: "mafia",
    title: "المافيا",
    desc: "أدوار سرية بالجوالات. بالليل المافيا تختار، وبالنهار الكل يصوّت.",
    who: "🧍 أدوار سرية – ٤ أو أكثر",
    min: 4,
    bg: "bg-mint",
  },
  {
    kind: "draw",
    scene: "draw",
    title: "ارسمها",
    desc: "واحد يرسم بجواله والرسمة تطلع على التلفزيون، والباقين يخمّنون.",
    who: "🧍 كل واحد لحاله – ٣ أو أكثر",
    min: 3,
    bg: "bg-rose",
  },
  {
    kind: "whois",
    scene: "whois",
    title: "مين فينا؟",
    desc: "سؤال عن الجمعة، والكل يصوّت بجواله. اللي ياخذ أكثر أصوات ياخذ اللقب.",
    who: "🧍 الكل يصوّت – ٣ أو أكثر",
    min: 3,
    bg: "bg-sand",
  },
  {
    kind: "guess",
    scene: "guess",
    title: "خمّنها",
    desc: "سؤال جوابه رقم، مثل كم برقر انباع أو كم طول برج. الأقرب للرقم ياخذ أكثر.",
    who: "🧍 لحالك أو 👥 فريقين – ٢ أو أكثر",
    min: 2,
    bg: "bg-saffron",
  },
  {
    kind: "geo",
    scene: "geo",
    title: "وين الصورة؟",
    desc: "صورة مكان على التلفزيون (السعودية أو الخليج أو العالم)، وكل واحد يحط دبوس على الخريطة بجواله.",
    who: "🧍 كل واحد لحاله – ٢ أو أكثر",
    min: 2,
    bg: "bg-sand",
  },
  {
    kind: "color",
    scene: "color",
    title: "تذكّر اللون",
    desc: "لون يطلع على التلفزيون ثواني ويختفي، وكل واحد يطلّع نفس الدرجة بجواله. أو واحد بس يشوفه ويوصفه، والباقين يطلّعونه من وصفه.",
    who: "🧍 كل واحد لحاله – ٢ أو أكثر",
    min: 2,
    bg: "bg-mint",
  },
  {
    kind: "emoji",
    scene: "emoji",
    title: "إيموجي",
    desc: "لغز بالإيموجي على التلفزيون: فيلم أو مثل أو مدينة. اكتب الجواب بجوالك، والأسرع ياخذ أكثر.",
    who: "🧍 كل واحد لحاله – ٢ أو أكثر",
    min: 2,
    bg: "bg-rose",
  },
  {
    kind: "password",
    scene: "password",
    title: "كلمة السر",
    desc: "واحد من كل فريق يشوف الكلمة ويكتب تلميحة من كلمة وحدة، وفريقه يخمّن. غلطوا؟ الدور للفريق الثاني والتلميحات تتجمع. أول تلميحة نقاطها أكثر.",
    who: "👥 فريقين – ٢ بكل فريق",
    min: 4,
    bg: "bg-saffron",
  },
  {
    kind: "trap",
    scene: "trap",
    title: "الفخ",
    desc: "كل جولة واحد يختار الفئة. يطلع سؤال، وكل واحد يكتب جواب غلط يقنع فيه الباقين، وبعدين الكل يدوّر الصح بين الفخوخ.",
    who: "🧍 كل واحد لحاله – ٣ أو أكثر",
    min: 3,
    bg: "bg-sky",
  },
  {
    kind: "baloot",
    scene: "baloot",
    title: "بلوت",
    desc: "البلوت السعودي كامل: صن وحكم وأشكل، مشاريع وبلوت، ودبل لين القهوة. أوراقك بجوالك والطاولة على التلفزيون، ولو ناقصكم أحد دلّول يكمّل.",
    who: "👥 أربعة (دلّول يكمّل الناقص)",
    min: 1,
    bg: "bg-mint",
  },
  {
    kind: "uno",
    scene: "uno",
    title: "أونو قعدة",
    desc: "أوراقك بجوالك والكومة على التلفزيون. طابق اللون أو الرقم، وأول واحد يخلّص أوراقه يكسب. ولا تنسى «باقي وحدة!».",
    who: "🧍 كل واحد لحاله – ٢ لين ١٠",
    min: 2,
    bg: "bg-rose",
  },
  {
    kind: "letters",
    scene: "letters",
    title: "اسم حيوان جماد",
    desc: "حرف على التلفزيون، وكل واحد يعبّي الخانات بجواله. اللي يخلّص أول يوقّف الباقين، والجواب اللي ما كتبه غيرك ياخذ أكثر.",
    who: "🧍 كل واحد لحاله – ٢ أو أكثر",
    min: 2,
    bg: "bg-saffron",
  },
  {
    kind: "lies",
    scene: "lies",
    title: "كذبة ولا حقيقة",
    desc: "معلومة غريبة ناقصة. كل واحد يكتب كذبة مقنعة، وبعدين الكل يدوّر الصح. نقاط لو لقطته، ونقاط لكل واحد صدّق كذبتك.",
    who: "🧍 كل واحد لحاله – ٣ أو أكثر",
    min: 3,
    bg: "bg-mint",
  },
  {
    kind: "wave",
    scene: "wave",
    title: "على نفس الموجة",
    desc: "مقياس بين طرفين (بارد ←→ حار). واحد يشوف الهدف بجواله ويعطي تلميح، والباقين يحطون المؤشر وين يتوقعون.",
    who: "🧍 كل واحد لحاله – ٣ أو أكثر",
    min: 3,
    bg: "bg-sand",
  },
  {
    kind: "funny",
    scene: "funny",
    title: "ضحّكنا",
    desc: "سؤال مفتوح على الشاشة، كل واحد يكتب أطرف جواب بجواله، والكل يصوّت للي ضحّكه. كل صوت بنقاط.",
    who: "🧍 كل واحد لحاله – ٣ أو أكثر",
    min: 3,
    bg: "bg-rose",
  },
  {
    kind: "proverb",
    scene: "proverb",
    title: "كمّل المثل",
    desc: "بداية مثل على الشاشة، وأول واحد يضغط الجرس يكمّله. المثل يختفي أول ما أحد يضغط!",
    who: "🧍 كل واحد لحاله – جرس بالجوال",
    min: 2,
    bg: "bg-saffron",
  },
];

export default function GamePicker({
  code,
  players,
  screenOnly = false,
  onBack,
  onChoose: choose,
  night,
  onNight,
}: {
  code: string;
  players: PlayerMeta[];
  screenOnly?: boolean;
  /** ترتيب السهرة لين الحين */
  night?: NightSummary | null;
  onNight?: () => void;
  onBack: () => void;
  onChoose: (c: GameChoice) => void;
}) {
  const { admin } = useAccount();
  // الألعاب اللي أخفتها الإدارة: ما تطلع للناس، والإدارة تشوفها بعلامة
  const [hidden, setHidden] = useState<string[] | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [badges, setBadges] = useState<Record<string, Badge>>({});
  const [banner, setBanner] = useState<Banner | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/games")
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setHidden(Array.isArray(d.hidden) ? d.hidden : []);
        if (Array.isArray(d.order)) setOrder(d.order);
        if (d.badges && typeof d.badges === "object") setBadges(d.badges);
        if (d.banner) setBanner(d.banner);
      })
      .catch(() => alive && setHidden([]));
    return () => {
      alive = false;
    };
  }, []);
  const [cats, setCats] = useState<Category[] | null>(null);
  const [error, setError] = useState(false);
  // جاي من صفحة لعبة (/host?game=fastest): نفتح لعبتها على طول، أو نبرزها في القائمة
  const [preferred] = useState(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("game"),
  );
  const [mode, setMode] = useState<Mode | null>(() => GAMES.find((g) => g.kind === preferred)?.mode ?? null);
  // فلتر فوق قائمة الألعاب
  const [filter, setFilter] = useState<"all" | "teams" | "solo" | "fits">("all");
  const [picked, setPicked] = useState<string[]>([]);
  /** كم فئة في لوحة التحدي: ٦ (الأصل) أو ٤ (لعبة أقصر) */
  const [catCount, setCatCount] = useState(6);
  const [spinning, setSpinning] = useState(false);
  const [played, setPlayed] = useState(() => seenCount());
  // اللعبة اللي انختارت وتنتظر إعداداتها
  const [setup, setSetup] = useState<GameChoice | null>(null);
  const [options, setOptions] = useState<GameOptions>({});
  const onChoose = (c: GameChoice) => {
    if (!GAME_OPTIONS[c.kind]?.length) return choose(c);
    setOptions(loadOptions(c.kind));
    setSetup(c);
  };

  // كل خطوة جديدة (اللعبة، الفئات، الإعدادات) تبدأ من فوق
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [mode, setup]);

  useEffect(() => {
    fetchCategories()
      .then(setCats)
      .catch(() => setError(true));
  }, []);

  const toggle = (id: string) => {
    if (!picked.includes(id) && picked.length >= catCount) {
      toast({ title: `اخترتوا ${ar(catCount)} فئات، شيلوا وحدة عشان تختارون غيرها`, mood: "think" });
      return;
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < catCount ? [...p, id] : p));
  };

  return (
    <HostShell title="وش نلعب؟ 🎯" code={code}>
      {error && (
        <p className="rounded-2xl bg-rose p-4">
          ما قدرنا نجيب الفئات. تأكد من النت وحدّث الصفحة.
        </p>
      )}

      {setup && (
        <SetupView
          setup={setup}
          options={options}
          players={screenOnly ? null : players.length}
          onChange={(key, value) => setOptions((o) => ({ ...o, [key]: value }))}
          onReset={() =>
            setOptions(
              Object.fromEntries(
                GAME_OPTIONS[setup.kind].map((d) => [d.key, d.def]),
              ),
            )
          }
          onStart={() => {
            saveOptions(setup.kind, options);
            choose({ ...setup, options });
          }}
        />
      )}

      {screenOnly && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[24px] bg-white px-5 py-3">
          <span className="font-display text-2xl">📺 تلعبون من الشاشة بس</span>
          <span className="text-lg">
            فريقين:{" "}
            {DEFAULT_TEAMS.map((t) => `${t.emoji} ${t.name}`).join(" و")}.
            وأحلى لو كل واحد يدخل بجواله ويلعب منه.
          </span>
          <button type="button" onClick={onBack}>
            📱 نبي ندخل بالجوالات
          </button>
        </div>
      )}

      {!setup && !mode && <SiteBanner banner={banner} inGame />}
      {!setup && !mode && night && onNight && <NightStrip night={night} onOpen={onNight} />}

      {!setup && !mode && hidden && !screenOnly && (
        <div role="radiogroup" aria-label="فلتر الألعاب" className="flex flex-wrap gap-2">
          {(
            [
              ["all", "كلها"],
              ["teams", "👥 فرق"],
              ["solo", "🧍 كل واحد لحاله"],
              ["fits", `✅ تناسب ${countAr(players.length, PLAYERS)}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={filter === id}
              onClick={() => setFilter(id)}
              className={`rounded-full px-5 py-2 font-display text-xl transition ${filter === id ? "bg-coffee text-paper" : "bg-white hover:bg-sand"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {!setup && !mode && hidden && (
        <div className="anim-in grid flex-1 grid-cols-1 content-start gap-5 md:grid-cols-2 xl:grid-cols-4">
          {sortGames(
            GAMES.filter((g) => (!screenOnly || g.screen) && (admin || !hidden.includes(g.kind)))
              .filter((g) =>
                screenOnly || filter === "all"
                  ? true
                  : filter === "teams"
                    ? g.who.includes("👥")
                    : filter === "solo"
                      ? g.who.includes("🧍")
                      : players.length >= g.min && !(g.kind === "baloot" && players.length > 4),
              ),
            (g) => g.kind,
            preferred ? [preferred, ...order] : order,
          ).map((g, i) => {
            const off = hidden.includes(g.kind);
            const badge = badges[g.kind];
            // «قريباً»: تطلع للناس بس ما تنلعب. الإدارة تقدر تجربها
            const soon = badge === "soon" && !admin;
            const short = !screenOnly && players.length < g.min;
            return (
              <button
                key={g.kind}
                type="button"
                disabled={short || soon}
                onClick={() =>
                  g.mode
                    ? setMode(g.mode)
                    : onChoose({ kind: g.kind } as GameChoice)
                }
                className={`pop-in relative flex flex-col items-start gap-2 rounded-[30px] p-4 text-start transition hover:scale-[1.02] hover:ring-4 hover:ring-coffee disabled:[filter:grayscale(0.6)_opacity(0.5)] disabled:hover:scale-100 ${g.bg} ${g.kind === preferred ? "ring-4 ring-shemagh" : ""} ${i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]"}`}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <Scene
                  id={g.scene}
                  className="aspect-[16/10] w-full rounded-[22px] ring-4 ring-coffee/10"
                />
                {/* العلامة بمكان ثابت: ركن البطاقة فوق */}
                {badge && (
                  <span className={`absolute end-6 top-6 rounded-full px-3 py-1 text-sm font-bold shadow-md ${badge === "soon" ? "bg-coffee text-paper" : "bg-shemagh text-white"}`}>
                    {BADGES[badge]}
                  </span>
                )}
                <span className="px-1 font-display text-4xl">{g.title}</span>
                {off && (
                  <span className="rounded-full bg-coffee px-3 py-1 text-sm font-bold text-paper">
                    🙈 مخفية عن الناس، تشوفها لأنك أدمن
                  </span>
                )}
                {/* سطرين بس: التفاصيل كاملة في الخطوة اللي بعدها */}
                <span className="line-clamp-2 px-1 text-lg leading-relaxed" title={g.desc}>{g.desc}</span>
                <span className="mt-auto px-1 font-medium">
                  {soon
                    ? "⏳ نجهّزها لكم، قريب تنفتح"
                    : short
                    ? `⏳ تحتاج ${ar(g.min)} لاعبين أو أكثر`
                    : screenOnly
                      ? "👥 فريقين من الشاشة"
                      : g.who}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!setup && mode === "outsider" && (
        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">🕵️ اختاروا نوع الكلمات</h2>
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 xl:grid-cols-4">
            <CategoryCard
              scene="mix"
              label="🎲 منوّع"
              highlight
              onClick={() => onChoose({ kind: "outsider", categoryId: null })}
            />
            {OUTSIDER_CATEGORIES.map((c) => (
              <CategoryCard
                key={c.id}
                scene={c.id}
                label={c.name}
                onClick={() => onChoose({ kind: "outsider", categoryId: c.id })}
              />
            ))}
          </div>
        </section>
      )}

      {!setup && mode === "fastest" && cats && (
        <section className="flex flex-col gap-5">
          <h2 className="font-display text-4xl">⚡ اختاروا الفئة</h2>
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 xl:grid-cols-4">
            <CategoryCard
              scene="mix"
              label="🎲 منوّع"
              highlight
              onClick={() => onChoose({ kind: "fastest", category: null })}
            />
          </div>
          {groupCategories(cats).map((g) => (
            <div key={g.title} className="flex flex-col gap-3">
              <h3 className="px-1 font-display text-3xl">{g.title}</h3>
              <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {g.items.map((c) => (
                  <CategoryCard
                    key={c.id}
                    scene={c.id}
                    label={c.name}
                    onClick={() => onChoose({ kind: "fastest", category: c })}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {!setup && mode === "board" && cats && (
        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-4xl">
              🎯 اختاروا {ar(catCount)} فئات ({ar(picked.length)}/{ar(catCount)})
            </h2>
            <div
              role="radiogroup"
              aria-label="كم فئة"
              className="flex gap-2 rounded-[18px] bg-white p-1.5"
            >
              {[4, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={catCount === n}
                  onClick={() => {
                    setCatCount(n);
                    setPicked((p) => p.slice(0, n));
                  }}
                  className={`rounded-[14px] px-4 py-2 font-display text-xl ${catCount === n ? "bg-saffron" : ""}`}
                >
                  {ar(n)} فئات {n === 4 ? "(أقصر)" : ""}
                </button>
              ))}
            </div>
          </div>
          {groupCategories(cats.filter((c) => !CHOICES_ONLY.has(c.id))).map((g) => (
            <div key={g.title} className="flex flex-col gap-3">
              <h3 className="px-1 font-display text-3xl">{g.title}</h3>
              <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {g.items.map((c) => (
                  <CategoryCard
                    key={c.id}
                    scene={c.id}
                    label={c.name}
                    pressed={picked.includes(c.id)}
                    onClick={() => toggle(c.id)}
                  />
                ))}
              </div>
            </div>
          ))}
          {/* شريط ثابت تحت: العداد والأزرار يبانون دايم مهما نزلتوا */}
          <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-[24px] bg-paper/90 p-3 shadow-[0_8px_30px_rgba(59,36,24,0.18)] backdrop-blur">
            <span className="px-2 font-display text-2xl">
              {ar(picked.length)}/{ar(catCount)}
            </span>
            <button
              type="button"
              disabled={spinning}
              onClick={() => {
                // دلّول يلف على الفئات شوي قبل ما يوقف (مثل الحظ)
                const pool = cats.filter((c) => !CHOICES_ONLY.has(c.id));
                const roll = () => [...pool].sort(() => Math.random() - 0.5).slice(0, catCount).map((c) => c.id);
                setSpinning(true);
                let n = 0;
                const t = setInterval(() => {
                  setPicked(roll());
                  if (++n >= 9) {
                    clearInterval(t);
                    setSpinning(false);
                  }
                }, 110);
              }}
              className="rounded-[18px] bg-white px-6 py-3 text-lg font-medium disabled:opacity-60"
            >
              {spinning ? "🎰 يلف…" : "🎰 دلّول يختار"}
            </button>
            <button
              type="button"
              disabled={picked.length !== catCount || spinning}
              onClick={() =>
                onChoose({
                  kind: "board",
                  categories: picked.map((id) =>
                    cats.find((c) => c.id === id)!,
                  ),
                })
              }
              className="rounded-[18px] bg-shemagh px-10 py-3 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)] disabled:opacity-50"
            >
              كمّل للإعدادات ⚙️
            </button>
          </div>
        </section>
      )}

      <footer className="mt-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() =>
            setup ? setSetup(null) : mode ? setMode(null) : onBack()
          }
         
        >
          {setup && mode
            ? "→ رجوع للفئات"
            : setup || mode
              ? "→ رجوع للألعاب"
              : "→ رجوع لغرفة الانتظار"}
        </button>
        <span className="flex items-center gap-3 text-[15px]">
          {played > 0 && (
            <button
              type="button"
              onClick={async () => {
                const ok = await ask({
                  title: "نصفّر اللي انلعب؟",
                  body: "قعدة تتذكر الأسئلة والكلمات اللي انلعبت على هذا الجهاز عشان ما تتكرر. لو صفّرتها ممكن تطلع لكم مرة ثانية.",
                  yes: "صفّرها",
                });
                if (!ok) return;
                resetSeen();
                setPlayed(0);
              }}
              className="opacity-70 hover:opacity-100"
              title="قعدة تتذكر وش انلعب على هذا الجهاز عشان ما يتكرر"
            >
              🔄 انلعب {ar(played)} سؤال وكلمة هنا، صفّرها
            </button>
          )}
          <span>
            {screenOnly ? "📺 من الشاشة" : `👥 ${countAr(players.length, PLAYERS)}`}
          </span>
        </span>
      </footer>
    </HostShell>
  );
}

/** مربع فئة: رسمة دلّول واسم الفئة تحتها */
function CategoryCard({
  scene,
  label,
  onClick,
  pressed,
  highlight = false,
}: {
  scene: string;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`group relative flex flex-col gap-2 overflow-hidden rounded-[28px] p-2.5 pb-3 text-center transition hover:-translate-y-1 hover:ring-4 hover:ring-coffee ${highlight ? "bg-shemagh text-white" : pressed ? "bg-saffron ring-4 ring-coffee" : "bg-white"}`}
    >
      <Scene id={scene} className="aspect-[16/10] w-full rounded-[20px]" />
      <span className="font-display text-[28px] leading-tight">{label}</span>
      {pressed && (
        <span className="absolute start-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-coffee text-xl text-paper">
          ✓
        </span>
      )}
    </button>
  );
}

/** صفحة إعدادات اللعبة: ملخص اللعبة على جنب، والإعدادات مقسّمة أقسام */
function SetupView({
  setup,
  options,
  players,
  onChange,
  onReset,
  onStart,
}: {
  setup: GameChoice;
  options: GameOptions;
  /** null = من الشاشة بس */
  players: number | null;
  onChange: (key: string, value: number) => void;
  onReset: () => void;
  onStart: () => void;
}) {
  const game = GAMES.find((g) => g.kind === setup.kind)!;
  const defs = GAME_OPTIONS[setup.kind] ?? [];
  const groups = (["time", "length", "rules"] as OptionGroup[]).filter((g) =>
    defs.some((d) => d.group === g),
  );
  const isDefault = defs.every((d) => options[d.key] === d.def);

  // وش اختاروا قبل الإعدادات: الفئة أو الفئات
  const picks: string[] =
    setup.kind === "board"
      ? setup.categories.map((c) => `${c.emoji} ${c.name}`)
      : setup.kind === "fastest"
        ? [
            setup.category
              ? `${setup.category.emoji} ${setup.category.name}`
              : "🎲 منوّع",
          ]
        : setup.kind === "outsider"
          ? [
              setup.categoryId
                ? (OUTSIDER_CATEGORIES.find((c) => c.id === setup.categoryId)
                    ?.name ?? "")
                : "🎲 منوّع",
            ]
          : [];

  return (
    <section className="anim-in grid flex-1 content-start gap-8 lg:grid-cols-[minmax(300px,380px)_1fr]">
      <aside
        className={`flex flex-col gap-3 self-start rounded-[30px] p-4 ${game.bg}`}
      >
        <Scene
          id={game.scene}
          className="aspect-[16/10] w-full rounded-[22px] ring-4 ring-coffee/10"
        />
        <h2 className="px-1 font-display text-4xl">{game.title}</h2>
        <p className="px-1 text-lg leading-relaxed">{game.desc}</p>
        <span className="px-1 font-medium">
          {players === null
            ? "📺 من الشاشة بس"
            : `${game.who} – ${countAr(players, PLAYERS)}`}
        </span>
        {picks.length > 0 && (
          <div className="flex flex-wrap gap-2 px-1">
            {picks.map((p) => (
              <span
                key={p}
                className="rounded-full bg-white/80 px-3 py-1 text-[15px] font-medium"
              >
                {p}
              </span>
            ))}
          </div>
        )}
      </aside>

      <div className="flex flex-col gap-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-4xl">⚙️ الإعدادات</h2>
          {!isDefault && (
            <button type="button" onClick={onReset}>
              ↺ رجّعها مثل ما كانت
            </button>
          )}
        </div>

        {groups.map((g) => (
          <div key={g} className="flex flex-col gap-3">
            <h3 className="text-xl font-bold opacity-75">{GROUP_TITLES[g]}</h3>
            <div className="grid gap-3 xl:grid-cols-2">
              {defs
                .filter((d) => d.group === g)
                .map((d) => (
                  <div
                    key={d.key}
                    className="flex flex-col gap-3 rounded-[24px] bg-white p-4"
                  >
                    <div className="flex flex-col">
                      <span className="text-xl font-bold">{d.label}</span>
                      {d.hint && (
                        <span className="text-[15px] opacity-70">{d.hint}</span>
                      )}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={d.label}
                      className="flex flex-wrap gap-2"
                    >
                      {d.choices.map((c) => {
                        const on = options[d.key] === c.value;
                        return (
                          <button
                            key={c.value}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => onChange(d.key, c.value)}
                            className={`rounded-[14px] px-4 py-2 font-display text-xl transition ${on ? "bg-saffron ring-[3px] ring-coffee" : "bg-paper hover:ring-[3px] hover:ring-coffee/30"}`}
                          >
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={onStart}
          className="self-start rounded-[18px] bg-shemagh px-10 py-3 font-display text-3xl text-white shadow-[0_6px_0_var(--color-shemagh-dark)]"
        >
          يلا نبدأ 🎲
        </button>
      </div>
    </section>
  );
}
