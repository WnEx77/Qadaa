import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { UnoCard, UnoColor } from "./uno";
import type { Card as BCard, Contract as BContract, HandResult as BResult, Project as BProject } from "./baloot";

/**
 * مفاتيح Supabase العامة. المفتاح «publishable» مصمم ينكشف في المتصفح،
 * فوجوده في الكود آمن. تقدر تغيّرها من متغيرات البيئة في Vercel.
 */
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://pmirsjwkdvfdkrfxslem.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_U4lk0p-j6yBBb2-EH8EdEQ_gLEzVIp6";

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY);
  return client;
}

export type TeamId = "a" | "b";

export type Team = { id: TeamId; name: string; emoji: string };

export const DEFAULT_TEAMS: Team[] = [
  { id: "a", name: "الصقور", emoji: "🦅" },
  { id: "b", name: "النمور", emoji: "🐆" },
];

export type PlayerMeta = {
  role: "player";
  id: string;
  name: string;
  emoji: string;
  /** الفريق تحدده الشاشة، مو الجوال */
  team: TeamId;
  pin?: string;
};

/** اللي يرسله الجوال في الحضور: بدون فريق */
export type PlayerPresence = Omit<PlayerMeta, "team">;

export type HostMeta = { role: "host"; id: string };

export type Meta = PlayerPresence | HostMeta;

/** الأسرع يكسب: اللي تشوفه الجوالات */
export type FastestState = {
  kind: "fastest";
  /** read: السؤال لحاله ٣ ثواني – question: الخيارات – reveal: الجواب – countdown: ٣ ثواني قبل اللي بعده */
  phase: "loading" | "read" | "question" | "reveal" | "countdown";
  countdown: number;
  index: number;
  total: number;
  questionId: string;
  category: string;
  question: string;
  options: string[];
  durationMs: number;
  answeredIds: string[];
  correctIndex: number | null;
  roundPoints: Record<string, number>;
  scores: Record<string, number>;
};

export type CellStatus = TeamId | "none" | null;
export type HelperId = "double" | "allin" | "shield" | "pit" | "block" | "swap" | "time" | "call" | "two";
/** وسائل الفريق: اللي اختاروها بس موجودة، و true يعني باقية ما انستخدمت */
export type Helpers = Partial<Record<HelperId, boolean>>;

/** لوحة التحدي: اللي تشوفه الجوالات */
export type BoardState = {
  kind: "board";
  phase: "loading" | "choose" | "pick" | "question" | "reveal";
  categories: { name: string; emoji: string }[];
  cells: CellStatus[][];
  turn: TeamId;
  scores: Record<TeamId, number>;
  helpers: Record<TeamId, Helpers>;
  doubleArmed: boolean;
  current: {
    cat: number;
    row: number;
    value: number;
    question: string;
    blocked: TeamId | null;
    doubled: boolean;
    allin?: boolean;
    shield?: boolean;
    pit?: boolean;
    two?: boolean;
    call?: boolean;
  } | null;
  answer: string | null;
  lastResult: { winner: TeamId | "none"; points: number; deltas?: Record<TeamId, number> } | null;
  /** خلص وقت السؤال (الجوالات تبيّنه) */
  timeUp?: boolean;
};

/** برا السالفة: اللي تشوفه الجوالات (الكلمة نفسها تنرسل لكل جوال على حدة) */
export type OutsiderState = {
  kind: "outsider";
  phase: "cards" | "ask" | "vote" | "reveal" | "guess" | "done";
  round: string;
  category: string;
  players: { id: string; name: string; emoji: string }[];
  readyIds: string[];
  ask: { from: string; to: string } | null;
  votedIds: string[];
  /** جولة تصويت ثانية بعد تعادل: التصويت بين هذول بس */
  candidates?: string[] | null;
  /** يزيد مع كل جولة تصويت، عشان الجوال يرجّع زر التصويت */
  voteRound?: number;
  /** كم واحد يختار كل لاعب (اثنين لو فيه اثنين برا السالفة) */
  picks?: number;
  tally: Record<string, number> | null;
  /** اللي برا السالفة (واحد أو اثنين): يطلعون بعد التصويت */
  outsiderIds: string[] | null;
  word: string | null;
  /** اللي انكشفوا منهم بالتصويت */
  caughtIds: string[] | null;
  guessOptions: string[] | null;
  /** اللي خمّنوا للحين */
  guessedIds: string[];
  /** تخمين كل واحد: صح / غلط / null ما خمّن */
  guessResults: Record<string, boolean | null> | null;
};

/** ولا كلمة */
export type TabooState = {
  kind: "taboo";
  phase: "ready" | "play" | "turnEnd";
  turn: number;
  totalTurns: number;
  team: TeamId;
  describerId: string | null;
  durationMs: number;
  scores: Record<TeamId, number>;
  turnCorrect: number;
  turnSkips: number;
  /** أقصى عدد تخطيات بالدور (٩٩ = مفتوح) */
  maxSkips: number;
  turnFouls: number;
  history: { word: string; result: "correct" | "skip" | "foul" }[];
};

/** توب ١٠ */
/** طرف في «توب ١٠»: فريق (a/b) أو لاعب لحاله (معرّفه) */
export type Top10Side = { id: string; name: string; emoji: string };
export type Top10State = {
  kind: "top10";
  phase: "guess" | "roundEnd";
  round: number;
  totalRounds: number;
  listId: string;
  title: string;
  /** true = فريقين، false = كل واحد لحاله */
  teams: boolean;
  /** الفريقين أو اللاعبين بترتيب الدور */
  sides: Top10Side[];
  /** الخانات: null = مخفية. side "none" = انكشفت بآخر الجولة بدون ما أحد يجيبها */
  slots: ({ text: string; side: string } | null)[];
  points: number[];
  /** معرّف الطرف اللي عليه الدور */
  turn: string;
  /** يزيد كل ما الدور ينتقل لطرف ثاني */
  turnNo: number;
  /** أخطاء الطرف اللي عليه الدور (الفرق: في دوره، الفردي: في الجولة) */
  strikes: number;
  /** الفردي: غلطات كل لاعب في الجولة (٣ ويطلع منها) */
  strikesBy: Record<string, number>;
  maxStrikes: number;
  secsLeft: number;
  scores: Record<string, number>;
  last: {
    text: string;
    side: string;
    name: string;
    slot: number;
    dup?: boolean;
    timeout?: boolean;
  } | null;
  /** يزيد مع كل محاولة: الجوال يعرف إن الدور تجدد */
  seq: number;
};

/** تلميحة (Codenames): a/b = الفريقين، n = محايد، x = القاتل */
export type CnColor = "a" | "b" | "n" | "x";
export type CodenamesState = {
  kind: "codenames";
  phase: "clue" | "guess" | "over";
  gameId: string;
  words: string[];
  revealed: (CnColor | null)[];
  turn: TeamId;
  spymasters: Record<TeamId, string | null>;
  clue: { word: string; count: number } | null;
  guessesLeft: number;
  remaining: Record<TeamId, number>;
  winner: TeamId | null;
  reason: "assassin" | "cleared" | null;
  last: { index: number; name: string; color: CnColor; team?: TeamId } | null;
  /** بآخر اللعبة تنكشف الألوان كلها للكل */
  key: CnColor[] | null;
};

/** وصّلها (خلية الحروف) */
export type HiveState = {
  kind: "hive";
  phase: "pick" | "question" | "buzzed" | "reveal" | "over";
  letters: string[];
  owner: (TeamId | null)[];
  turn: TeamId;
  cell: number | null;
  question: string | null;
  buzz: { id: string; name: string; team: TeamId } | null;
  tried: TeamId[];
  answer: string | null;
  winner: TeamId | null;
  path: number[] | null;
  seq: number;
  /** الثواني الباقية للجواب بعد الجرس (لو المضيف اختار وقت) */
  timeLeft?: number | null;
};

/** المافيا */
export type MafiaRole = "mafia" | "doctor" | "detective" | "citizen";
export type MafiaState = {
  kind: "mafia";
  phase: "roles" | "night" | "day" | "vote" | "verdict" | "over";
  gameId: string;
  round: number;
  players: { id: string; name: string; emoji: string }[];
  alive: string[];
  readyIds: string[];
  /** كم واحد خلّص دوره بالليل (بدون ما نقول مين) */
  nightDone: number;
  nightNeeded: number;
  news: { killed: string | null; saved: boolean } | null;
  secsLeft: number;
  votedIds: string[];
  tally: Record<string, number> | null;
  /** role = null لو الدور سر (من الإعدادات) */
  eliminated: { id: string; role: MafiaRole | null } | null;
  winner: "mafia" | "town" | null;
  roles: Record<string, MafiaRole> | null;
};

/** ارسمها */
export type DrawState = {
  kind: "draw";
  phase: "choose" | "draw" | "reveal" | "over";
  /** رقم فريد لكل دور رسم */
  round: string;
  turn: number;
  totalTurns: number;
  drawerId: string;
  players: { id: string; name: string; emoji: string }[];
  /** الكلمة بشرطات، وتنكشف حروف مع الوقت */
  hint: string;
  secsLeft: number;
  guessedIds: string[];
  scores: Record<string, number>;
  /** آخر التخمينات: النص يختفي لو صح، وnear = قريبة */
  feed: {
    n: number;
    by: string;
    text: string | null;
    ok: boolean;
    near: boolean;
  }[];
  word: string | null;
};

/** مين فينا؟ */
export type WhoisState = {
  kind: "whois";
  phase: "question" | "reveal" | "over";
  index: number;
  total: number;
  qid: string;
  question: string;
  title: string;
  players: { id: string; name: string; emoji: string }[];
  votedIds: string[];
  secsLeft: number;
  tally: Record<string, number> | null;
  winners: string[] | null;
  /** مين صوّت لمين (لو الأصوات مكشوفة) */
  votes: Record<string, string> | null;
  /** الألقاب اللي أخذها كل واحد */
  titles: Record<string, string[]>;
};

/** تذكّر اللون */
export type ColorState = {
  kind: "color";
  /** ready: استعدوا، show: اللون على التلفزيون، clue: الواصف يكتب وصفه، pick: الجوالات تختار، reveal: الكشف */
  phase: "calibrate" | "ready" | "show" | "clue" | "pick" | "reveal" | "over";
  /** وضع «واحد يوصف»: مين يوصف هاللون، ووش كتب */
  describerId?: string | null;
  clue?: string | null;
  /** وقت المطابقة: الألوان اللي تطلع بالجوالات */
  refs?: { h: number; s: number; b: number }[] | null;
  /** رقم فريد للجولة عشان اختيار قديم ما ينحسب */
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  players: { id: string; name: string; emoji: string }[];
  submittedIds: string[];
  /** اللون واختيارات الكل: تطلع للجوالات بعد الكشف بس */
  target: { h: number; s: number; b: number } | null;
  guesses: Record<string, { h: number; s: number; b: number }> | null;
  points: Record<string, number> | null;
  scores: Record<string, number>;
};

/** وين الصورة؟ */
export type GeoState = {
  kind: "geo";
  phase: "ready" | "pick" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  players: { id: string; name: string; emoji: string }[];
  submittedIds: string[];
  /** الصورة تطلع على التلفزيون بس، والجوال يعرض الخريطة */
  credit: string | null;
  /** أي خريطة: السعودية أو الخليج أو العالم */
  map: "saudi" | "gulf" | "world";
  /** بعد الكشف: المكان الصح وتخمينات الكل */
  answer: { lat: number; lng: number; place: string } | null;
  guesses: Record<string, { lat: number; lng: number }> | null;
  km: Record<string, number> | null;
  points: Record<string, number> | null;
  scores: Record<string, number>;
};

/** خمّنها: سؤال جوابه رقم، وكل واحد يكتب تخمينه */
export type GuessState = {
  kind: "guess";
  phase: "ready" | "pick" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  players: { id: string; name: string; emoji: string; team?: TeamId }[];
  /** فرق ولا كل واحد لحاله */
  teams: boolean;
  submittedIds: string[];
  question: { text: string; note: string | null; unit: string; category: string } | null;
  /** بعد الكشف */
  answer: number | null;
  explanation: string | null;
  guesses: Record<string, number> | null;
  points: Record<string, number> | null;
  scores: Record<string, number>;
  teamScores: Record<TeamId, number>;
};

/** إيموجي: لغز بالإيموجي على التلفزيون، والكل يكتب الجواب بجواله */
export type EmojiState = {
  kind: "emoji";
  phase: "ready" | "open" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  players: { id: string; name: string; emoji: string }[];
  puzzle: { emoji: string; category: string; shape: string | null; first: string | null } | null;
  /** اللي حلّوا بالترتيب، ونقاط كل واحد بهاللغز */
  solved: { id: string; pts: number }[];
  /** كم محاولة غلط لكل لاعب بهاللغز (عشان الجوال يقول «مو هذا») */
  misses: Record<string, number>;
  answer: string | null;
  scores: Record<string, number>;
};

/** أونو قعدة: الأوراق بالجوالات والكومة على التلفزيون */
export type UnoState = {
  kind: "uno";
  /** play: اللعب شغّال، roundover: أحد خلّص أوراقه، over: أحد وصل الهدف */
  phase: "play" | "roundover" | "over";
  gameId: string;
  /** رقم فريد لكل جولة (توزيع جديد) */
  rid: string;
  roundNo: number;
  players: { id: string; name: string; emoji: string }[];
  /** ترتيب اللعب، و dir = ١ مع الترتيب أو −١ عكسه */
  order: string[];
  dir: 1 | -1;
  turn: string;
  counts: Record<string, number>;
  top: UnoCard;
  color: UnoColor;
  pile: number;
  /** كم ورقة لازم يسحبها اللي عليه الدور (من +٢ و+٤ المكدّسة) */
  pending: number;
  /** اللي عليه الدور سحب ورقة تنلعب، ويقرر يلعبها أو يخليها */
  drew: string | null;
  /** آخر حركة: للشاشة والجوالات */
  last: { by: string; text: string; card: UnoCard | null; seq: number } | null;
  /** لاعب عنده ورقة وحدة وما قال «باقي وحدة!»: الباقين يقدرون يقفطونه */
  exposed: string | null;
  /** قالوا «باقي وحدة!» */
  called: string[];
  secsLeft: number | null;
  stacking: boolean;
  target: number;
  scores: Record<string, number>;
  /** نهاية الجولة: الفايز، ونقاط أوراق كل واحد، والأوراق اللي بقت */
  winner: string | null;
  handPts: Record<string, number> | null;
  hands: Record<string, UnoCard[]> | null;
};

/** بلوت: أربعة مقاعد (٠ و٢ فريق a، ١ و٣ فريق b)، والأوراق بالجوالات */
export type BalootState = {
  kind: "baloot";
  /** seat: ترتيب الجلسة، bid: الشراء، double: الدبل، play: اللعب، hand: نتيجة التوزيعة، over: خلصت */
  phase: "seat" | "bid" | "double" | "play" | "hand" | "over";
  /** رقم فريد لكل توزيعة */
  hid: string;
  handNo: number;
  seats: { id: string; name: string; emoji: string; bot: boolean }[];
  teamNames: Record<TeamId, string>;
  dealer: number;
  /** المقعد اللي عليه الدور */
  turn: number | null;
  flip: BCard | null;
  bidRound: 1 | 2;
  bids: (string | null)[];
  contract: BContract | null;
  mult: number;
  coffee: boolean;
  counts: number[];
  trick: { seat: number; card: BCard }[];
  lastTrick: { plays: { seat: number; card: BCard }[]; winner: number } | null;
  tricks: Record<TeamId, number>;
  /** المشاريع بعد أول لمّة */
  projects: BProject[] | null;
  projWinner: TeamId | null;
  balootSeat: number | null;
  /** أعلنوا مشروع بأول أكلة (يبان قبل ما تنكشف المشاريع) */
  declared: boolean[];
  scores: Record<TeamId, number>;
  target: number;
  secsLeft: number | null;
  result: BResult | null;
  hands: BCard[][] | null;
  winner: TeamId | null;
  log: string;
  seq: number;
};

/** اسم حيوان جماد: حرف على التلفزيون، وكل واحد يعبّي الخانات بجواله */
export type LettersState = {
  kind: "letters";
  /** write: يكتبون، review: الشاشة تراجع الأجوبة، reveal: النقاط */
  phase: "ready" | "write" | "review" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  letter: string;
  cats: string[];
  secsLeft: number;
  /** أحد ضغط «خلصت»: الباقين عندهم ثواني */
  stopBy: string | null;
  players: { id: string; name: string; emoji: string }[];
  filledIds: string[];
  /** بعد الكتابة: أجوبة الكل، والمرفوضة (مفتاحها لاعب:خانة) ونقاط الجولة */
  answers: Record<string, string[]> | null;
  rejected: string[];
  points: Record<string, number> | null;
  scores: Record<string, number>;
};

/** كذبة ولا حقيقة: معلومة غريبة ناقصة، كل واحد يكتب كذبة، وبعدين الكل يدوّر الصح */
export type LiesState = {
  kind: "lies";
  phase: "ready" | "write" | "vote" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  players: { id: string; name: string; emoji: string }[];
  question: { text: string; category: string } | null;
  submittedIds: string[];
  /** اللي كتبوا الجواب الصح بالغلط: يكتبون كذبة ثانية */
  truthHits: string[];
  /** وقت التصويت: الخيارات بدون أصحابها، ومعها مين كتبها عشان الجوال يخفي كذبته */
  options: { id: string; text: string; authors: string[] }[] | null;
  votedIds: string[];
  /** الكشف */
  truthId: string | null;
  votes: Record<string, string> | null;
  points: Record<string, number> | null;
  scores: Record<string, number>;
};

/** كلمة السر: في كل فريق واحد يشوف الكلمة ويكتب تلميحة من كلمة وحدة، وفريقه يخمّن.
 *  لو غلطوا يروح الدور للفريق الثاني، وكل التلميحات يشوفها الكل. أول تلميحة نقاطها أكثر */
export type PasswordState = {
  kind: "password";
  phase: "ready" | "clue" | "guess" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  turn: TeamId;
  /** اللي يلمّح من كل فريق هالكلمة */
  givers: Record<TeamId, string | null>;
  /** كل اللي شافوا الكلمة من كل فريق (الملمّح يتغير مع كل غلطة)، وهذولا ما يخمّنون */
  seen?: Record<TeamId, string[]>;
  teams: { id: TeamId; name: string; emoji: string }[];
  players: { id: string; name: string; emoji: string; team: TeamId }[];
  clues: { team: TeamId; text: string; guess: string | null; ok?: boolean }[];
  /** نقاط التلميحة الجاية */
  worth: number;
  scores: Record<TeamId, number>;
  /** الكشف */
  word: string | null;
  winner: TeamId | null;
  /** آخر رفض لتلميحة (مثلاً فيها الكلمة نفسها) */
  rejected: string | null;
};

/** الفخ: كل جولة واحد يختار الفئة، يطلع سؤال، وكل واحد يكتب جواب غلط مقنع (فخ)، وبعدين الكل يدوّر الصح */
export type TrapState = Omit<LiesState, "kind" | "phase" | "question"> & {
  kind: "trap";
  phase: "pick" | "ready" | "write" | "vote" | "reveal" | "over";
  question: { text: string; category: string; image: string | null; numeric: { prefix: string; suffix: string } | null } | null;
  /** اللي يختار الفئة هالجولة، والفئات اللي قدامه */
  chooser: string | null;
  choices: { id: string; name: string; emoji: string }[] | null;
};

/** على نفس الموجة: ملمّح يشوف نقطة على مقياس بين طرفين، ويعطي تلميح، والباقين يخمّنون مكانها */
export type WaveState = {
  kind: "wave";
  phase: "ready" | "clue" | "guess" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  players: { id: string; name: string; emoji: string }[];
  giverId: string;
  card: { left: string; right: string };
  clue: string | null;
  submittedIds: string[];
  /** بعد الكشف */
  target: number | null;
  guesses: Record<string, number> | null;
  points: Record<string, number> | null;
  scores: Record<string, number>;
};

/** ضحّكنا: سؤال مفتوح، كل واحد يكتب أطرف جواب، والكل يصوّت */
export type FunnyState = {
  kind: "funny";
  phase: "ready" | "write" | "vote" | "reveal" | "over";
  rid: string;
  index: number;
  total: number;
  secsLeft: number;
  players: { id: string; name: string; emoji: string }[];
  prompt: string | null;
  submittedIds: string[];
  /** وقت التصويت: الأجوبة بدون أسماء (author عشان الجوال يخفي جوابه) */
  options: { id: string; text: string; author: string; authors?: string[] }[] | null;
  votedIds: string[];
  votes: Record<string, string> | null;
  points: Record<string, number> | null;
  scores: Record<string, number>;
};

/** كمّل المثل */
export type ProverbState = {
  kind: "proverb";
  phase: "countdown" | "open" | "buzzed" | "reveal" | "over";
  index: number;
  total: number;
  /** يزيد كل ما انفتح الجرس، عشان ضغطة قديمة ما تنحسب */
  seq: number;
  /** بداية المثل: تختفي أول ما أحد يضغط الجرس */
  start: string | null;
  /** باقي المثل: يطلع بعد الحكم */
  answer: string | null;
  buzz: { id: string; name: string } | null;
  /** اللي غلطوا بهالمثل وما يقدرون يضغطون مرة ثانية */
  locked: string[];
  secsLeft: number;
  /** خلص الوقت: ما ننتقل لحالنا، ننتظر الشاشة أو المقدّم يقررون */
  timeUp?: boolean;
  scores: Record<string, number>;
  players: { id: string; name: string; emoji: string }[];
  result: {
    kind: "correct" | "wrong" | "timeout" | "nobody";
    by: string | null;
  } | null;
};

/** رسالة خاصة لجوال واحد */
export type PrivateData =
  | { kind: "pw-word"; rid: string; word: string }
  | {
      kind: "outsider-card";
      round: string;
      insider: boolean;
      word: string | null;
      category: string;
    }
  | {
      kind: "taboo-card";
      cardId: string;
      word: string;
      taboo: string[];
      role: "describer" | "watcher";
    }
  | { kind: "codenames-key"; gameId: string; colors: CnColor[] }
  | {
      kind: "mafia-role";
      gameId: string;
      role: MafiaRole;
      mates: string[];
      checks: { round: number; name: string; isMafia: boolean }[];
    }
  | { kind: "wave-target"; round: string; target: number }
  | { kind: "uno-hand"; rid: string; hand: UnoCard[]; drawn: string | null }
  | { kind: "baloot-hand"; hid: string; seat: number; hand: BCard[]; ask: { type: "bid" | "double"; options: string[] } | { type: "play"; legal: BCard[] } | null; declare?: string[]; baloot?: boolean }
  | { kind: "color-target"; round: string; target: { h: number; s: number; b: number } }
  | {
      kind: "draw-word";
      round: string;
      options: string[] | null;
      word: string | null;
    }
  | null;

export type GameState =
  | FastestState
  | TrapState
  | PasswordState
  | BoardState
  | OutsiderState
  | TabooState
  | Top10State
  | CodenamesState
  | HiveState
  | MafiaState
  | DrawState
  | WhoisState
  | ColorState
  | GeoState
  | GuessState
  | ProverbState
  | EmojiState
  | LettersState
  | LiesState
  | WaveState
  | FunnyState
  | UnoState
  | BalootState;

import type { NightSummary } from "./night";

export type Results = {
  kind: GameState["kind"];
  headline?: string;
  teamScores: Record<TeamId, number>;
  players: {
    id?: string;
    name: string;
    emoji: string;
    team: TeamId;
    score: number;
  }[];
  /** لعبة فردية: الترتيب بالنقاط للاعبين، مو للفرق */
  solo?: boolean;
  /** الفايز لو ما ينحسب بالنقاط (مثل تلميحة: اللي يكشف القاتل يخسر) */
  winnerTeam?: TeamId;
  /** انتهت بدون فايز (مثل وصّلها لو محد وصّل) */
  noWinner?: boolean;
};

/** ما يرسله المضيف لكل الجوالات */
export type RoomState = {
  status: "lobby" | "picking" | "teams" | "playing" | "results" | "night";
  /** الشاشة موقفة اللعبة مؤقتاً */
  paused?: boolean;
  /** اللعبة اللي اختاروها (تبان بالجوالات وقت توزيع الفرق) */
  gameKind: GameState["kind"] | null;
  teams: Team[];
  /** توزيع اللاعبين على الفرق: id اللاعب → الفريق */
  assign: Record<string, TeamId>;
  presenterId: string | null;
  game: GameState | null;
  results: Results | null;
  /** ترتيب السهرة (كل ألعاب القعدة) وألقابها */
  night?: NightSummary | null;
};

/** اللي ترسله الجوالات للشاشة */
export type PlayerAction =
  | { type: "answer"; from: string; questionId: string; option: number }
  | { type: "judge"; from: string; winner: TeamId | "none" }
  | { type: "reveal"; from: string }
  | { type: "ready"; from: string }
  | { type: "vote"; from: string; target: string }
  | { type: "guess"; from: string; word: string }
  | { type: "start-turn"; from: string }
  | {
      type: "taboo";
      from: string;
      cardId: string;
      result: "correct" | "skip" | "foul";
    }
  | { type: "top10"; from: string; listId: string; text: string }
  | { type: "cn-clue"; from: string; word: string; count: number }
  | { type: "cn-pick"; from: string; index: number }
  | { type: "cn-pass"; from: string }
  | { type: "buzz"; from: string; seq: number }
  | { type: "mafia-night"; from: string; target: string; round: number }
  | { type: "draw-pick"; from: string; round: string; index: number }
  | { type: "draw-guess"; from: string; round: string; text: string }
  | { type: "whois-vote"; from: string; qid: string; target: string }
  | { type: "color-pick"; from: string; rid: string; h: number; s: number; b: number }
  | { type: "color-clue"; from: string; rid: string; text: string }
  | { type: "geo-pick"; from: string; rid: string; lat: number; lng: number }
  | { type: "guess-pick"; from: string; rid: string; value: number }
  | { type: "verdict"; from: string; seq: number; ok: boolean }
  | { type: "emoji-try"; from: string; rid: string; text: string }
  | { type: "letters-fill"; from: string; rid: string; answers: string[] }
  | { type: "letters-stop"; from: string; rid: string }
  | { type: "lies-write"; from: string; rid: string; text: string }
  | { type: "lies-vote"; from: string; rid: string; option: string }
  | { type: "trap-pick"; from: string; rid: string; category: string }
  | { type: "pw-clue"; from: string; rid: string; text: string }
  | { type: "pw-guess"; from: string; rid: string; text: string }
  | { type: "wave-clue"; from: string; rid: string; text: string }
  | { type: "wave-guess"; from: string; rid: string; value: number }
  | { type: "funny-write"; from: string; rid: string; text: string }
  | { type: "funny-vote"; from: string; rid: string; option: string }
  | { type: "baloot"; from: string; hid: string; move: string }
  | { type: "uno-play"; from: string; rid: string; card: string; color?: UnoColor | null; call?: boolean }
  | { type: "uno-draw"; from: string; rid: string }
  | { type: "uno-keep"; from: string; rid: string }
  | { type: "uno-call"; from: string; rid: string }
  | { type: "uno-catch"; from: string; rid: string; target: string };

/** أسماء الألعاب للعرض والمشاركة */
export const GAME_TITLES: Record<GameState["kind"], string> = {
  fastest: "⚡ الأسرع يكسب",
  board: "🎯 لوحة التحدي",
  outsider: "🕵️ برا السالفة",
  taboo: "🤐 ولا كلمة",
  top10: "🔟 توب ١٠",
  codenames: "💡 تلميحة",
  hive: "🐝 وصّلها",
  mafia: "🎭 المافيا",
  draw: "🎨 ارسمها",
  whois: "👀 مين فينا؟",
  color: "🌈 تذكّر اللون",
  geo: "📍 وين الصورة؟",
  guess: "🔢 خمّنها",
  proverb: "📜 كمّل المثل",
  emoji: "😎 إيموجي",
  letters: "✍️ اسم حيوان جماد",
  lies: "🤥 كذبة ولا حقيقة",
  trap: "🪤 الفخ",
  password: "🔑 كلمة السر",
  wave: "📡 على نفس الموجة",
  funny: "😂 ضحّكنا",
  uno: "🃏 أونو قعدة",
  baloot: "♠️ بلوت",
};

/** ألعاب الفرق: بعد اختيارها تطلع شاشة توزيع الفرق، والرقم = أقل عدد بكل فريق */
/** الألعاب اللي فيها دور للمقدّم (يحكم من جواله). في الباقي يتابع بس */
export const PRESENTER_GAMES: string[] = ["board", "hive", "proverb"];

export const TEAM_GAMES: Partial<Record<GameState["kind"], number>> = {
  board: 1,
  taboo: 1,
  password: 2,
  top10: 1,
  codenames: 2,
  hive: 1,
};

export const BOARD_VALUES = [200, 200, 400, 400, 600, 600] as const;
export const BOARD_DIFFICULTY = [1, 1, 2, 2, 3, 3] as const;

export const otherTeam = (t: TeamId): TeamId => (t === "a" ? "b" : "a");

/** أرقام عربية للعرض */
export const ar = (n: number) => n.toLocaleString("ar-SA");

/**
 * العدد مع المعدود صح: ١ «ثانية وحدة»، ٢ «ثانيتين»، ٣–١٠ «٥ ثواني»، ١١ وفوق «١٥ ثانية»
 * w = [المفرد مع العدد ١، المثنى، الجمع (٣–١٠)، المفرد بعد ١٠]
 */
export const countAr = (n: number, w: [string, string, string, string]) =>
  n === 1 ? w[0] : n === 2 ? w[1] : n >= 3 && n <= 10 ? `${ar(n)} ${w[2]}` : `${ar(n)} ${w[3]}`;
export const SECS: [string, string, string, string] = ["ثانية وحدة", "ثانيتين", "ثواني", "ثانية"];
export const PLAYERS: [string, string, string, string] = ["لاعب واحد", "لاعبين", "لاعبين", "لاعب"];

/** عدّاد دقايق:ثواني بأرقام عربية، معزول عشان ما ينقلب مع النص العربي (١:٥٨ مو ٥٨:١) */
export const fmtClock = (secs: number) => {
  const s = Math.max(0, Math.round(secs));
  return `\u2066${ar(Math.floor(s / 60))}:${ar(s % 60).padStart(2, "٠")}\u2069`;
};

export const AVATARS = [
  "😎",
  "🤓",
  "🥸",
  "🤠",
  "😂",
  "🥳",
  "🤩",
  "😇",
  "🦁",
  "🐫",
];

export const channelName = (code: string) => `qadaa-room-${code}`;
/** قناة الرسم: الجوال اللي يرسم يرسل الخطوط للشاشة بس، عشان ما تزحم قناة الغرفة */
export const drawChannelName = (code: string) => `qadaa-draw-${code}`;

/** يحوّل الأرقام العربية إلى إنجليزية ويشيل أي شي غير رقم */
export function normalizeDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\D/g, "");
}

export function randomDigits(length: number) {
  let s = "";
  for (let i = 0; i < length; i++) s += Math.floor(Math.random() * 10);
  if (s.startsWith("0"))
    s = String(1 + Math.floor(Math.random() * 9)) + s.slice(1);
  return s;
}

/**
 * وضع التجربة: لاعب افتراضي يفتح صفحة الدخول داخل لوحة التجربة برابط فيه tester=…
 * كل واحد له مفاتيح تخزين خاصة، عشان كذا كم لاعب يعيشون بنفس المتصفح بدون ما يتلخبطون
 */
export function testerId(): string | null {
  if (typeof window === "undefined") return null;
  const t = new URLSearchParams(window.location.search).get("tester");
  return t && /^[A-Za-z0-9-]{1,32}$/.test(t) ? t : null;
}
export function testerKey(key: string) {
  const t = testerId();
  return t ? `${key}--${t}` : key;
}

/** معرّف ثابت لهذا الجهاز، عشان لو انقطع النت يرجع اللاعب بنفس مكانه */
export function deviceId() {
  const KEY = testerKey("qadaa-device-id");
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

/** يفك قائمة الحضور من Supabase إلى قائمة بسيطة */
export function flattenPresence(state: Record<string, Meta[]>): Meta[] {
  return Object.values(state)
    .map((metas) => metas.at(-1)!)
    .filter(Boolean);
}
