/**
 * مود ١ ضد ١: لاعبين ما يعرفون بعض، كل واحد من جهازه، بدون تلفزيون.
 * واحد منهم (أو جهازك لو تلعب ضد دلّول) يدير اللعبة: يجيب الأسئلة، يحسب النقاط، ويرسل الحالة.
 * هنا كل شي ما يحتاج React: الأنواع، تحميل المحتوى، النقاط، وتصرفات دلّول.
 */
import { matches, shuffled } from "./answer-match";
import { type Hsb, colorScore, randomColor } from "./colors";
import { EMOJI_CATS, EMOJI_PUZZLES, answerShape, emojiPoints } from "./emoji";
import { type LatLng, type MapId, distanceKm, geoScore, loadGeoPlaces, mapOf } from "./geo";
import { guessScore, loadGuessQuestions } from "./guess";
import { fetchCategories, fetchQuestions, markSeen, shuffledOptions } from "./questions";
import { matchGuess, pickLists, slotPoints } from "./top10";
import { type UnoCard, type UnoColor, type UnoLast, UNO_COLORS, UnoTable, botPick } from "./uno";

export type DuelGame = "fastest" | "guess" | "geo" | "emoji" | "color" | "top10" | "uno";
export type BotLevel = 1 | 2 | 3;

/** adminOnly: لعبة جديدة مخفية، تطلع بالتصويت للإدارة بس */
export const DUEL_GAMES: { kind: DuelGame; title: string; scene: string; desc: string; adminOnly?: boolean }[] = [
  { kind: "fastest", title: "الأسرع يكسب", scene: "fastest", desc: "سؤال وأربع خيارات، الصح الأسرع ياخذ أكثر" },
  { kind: "guess", title: "خمّنها", scene: "guess", desc: "سؤال جوابه رقم، الأقرب يكسب" },
  { kind: "geo", title: "وين الصورة؟", scene: "geo", desc: "حط دبوس على مكان الصورة" },
  { kind: "emoji", title: "إيموجي", scene: "emoji", desc: "أول واحد يحل اللغز" },
  { kind: "color", title: "تذكّر اللون", scene: "color", desc: "احفظ اللون وطلّعه من الذاكرة" },
  { kind: "top10", title: "توب ١٠", scene: "top10", desc: "قائمة، وكل واحد بدوره، و٣ غلطات" },
  { kind: "uno", title: "أونو قعدة", scene: "uno", desc: "طابق اللون أو الرقم، وخلّص أوراقك قبله", adminOnly: true },
];
export const gameTitle = (k: DuelGame | null) => DUEL_GAMES.find((g) => g.kind === k)?.title ?? "";

export const BOT_NAMES: Record<BotLevel, string> = { 1: "سهل", 2: "متوسط", 3: "صعب" };

/**
 * اللعب ضد ناس عشوائيين: مطفي لين يكثر المستخدمين (ما نبي أحد ينتظر خصم ما يجي).
 * الحين الصفحة «طفشان؟ العب مع دلّول»: ضد الكمبيوتر بس. نرجّعها بتغيير هذا لـ true.
 */
export const DUEL_ONLINE = false;

/** التصويت على اللعبة */
export const VOTE_MS = 15_000;
/** بعدها يطلع زر «العب ضد دلّول» */
export const WAIT_BOT_MS = 20_000;
/** لافتة اللعبة المختارة قبل أول جولة */
export const INTRO_MS = 3_500;
/** كشف الجواب بين الجولات */
export const REVEAL_MS = 5_500;
/** تذكّر اللون: كم ثانية يبين اللون */
export const COLOR_SHOW_MS = 3_000;

export const ROUNDS: Record<DuelGame, number> = { fastest: 5, guess: 5, geo: 5, emoji: 5, color: 5, top10: 3, uno: 1 };
/** وقت الجولة (توب ١٠: وقت الدور) */
export const ROUND_MS: Record<DuelGame, number> = {
  fastest: 15_000,
  guess: 25_000,
  geo: 30_000,
  emoji: 30_000,
  color: COLOR_SHOW_MS + 20_000,
  top10: 20_000,
  uno: 15_000,
};
/** أونو قعدة بـ١ ضد ١: كل القوانين شغّالة */
export const UNO_RULES = { stacking: true, drawUntil: true, callOn: true };
/** توب ١٠: كم غلطة لكل لاعب */
export const TOP10_STRIKES = 3;

export type DuelPlayer = { id: string; name: string; emoji: string; bot?: BotLevel };

/** اللي يشوفه الاثنين من الجولة (بدون الجواب لين الكشف) */
export type RoundPub =
  | {
      kind: "fastest";
      category: string;
      question: string;
      image: string | null;
      options: string[];
      correct?: number;
      picks?: Record<string, { opt: number; ms: number } | null>;
    }
  | {
      kind: "guess";
      question: string;
      note: string | null;
      unit: string;
      answer?: number;
      explanation?: string | null;
      guesses?: Record<string, number | null>;
    }
  | {
      kind: "geo";
      image: string;
      credit: string | null;
      map: MapId;
      answer?: LatLng & { place: string };
      guesses?: Record<string, LatLng | null>;
      km?: Record<string, number | null>;
    }
  | {
      kind: "emoji";
      emoji: string;
      cat: string;
      shape: string;
      hint: string | null;
      /** مين حلّها وترتيبه (٠ = الأول) */
      solved: Record<string, number>;
      answer?: string;
    }
  | {
      kind: "color";
      target: Hsb;
      guesses?: Record<string, Hsb | null>;
    }
  | {
      kind: "top10";
      title: string;
      note: string | null;
      size: number;
      /** الخانات اللي انكشفت (النص) */
      slots: (string | null)[];
      by: (string | null)[];
      turn: string | null;
      strikes: Record<string, number>;
      last: { id: string; text: string; ok: boolean | "dup" } | null;
      /** كل الأجوبة، بالكشف بس */
      all?: string[];
    }
  | {
      kind: "uno";
      top: UnoCard;
      color: UnoColor;
      turn: string | null;
      pending: number;
      counts: Record<string, number>;
      /** أوراق الاثنين: كل جهاز يعرض أوراقه بس */
      hands: Record<string, UnoCard[]>;
      drew: string | null;
      drawn: string | null;
      last: UnoLast | null;
      exposed: string | null;
      called: string[];
      pile: number;
      winner?: string | null;
      handPts?: Record<string, number>;
    };

/** اللي يعرفه المدير بس */
export type RoundSecret =
  | { kind: "fastest"; correct: number }
  | { kind: "guess"; answer: number; explanation: string | null }
  | { kind: "geo"; answer: LatLng & { place: string } }
  | { kind: "emoji"; answers: string[] }
  | { kind: "color" }
  | { kind: "top10"; answers: string[][] }
  | { kind: "uno" };

export type RoundItem = { id: string; pub: RoundPub; secret: RoundSecret };

export type DuelPhase = "wait" | "vote" | "intro" | "play" | "reveal" | "over";

export type DuelState = {
  /** يزيد مع كل تحديث */
  seq: number;
  /** ساعة المدير وقت الإرسال، عشان الجهاز الثاني يحسب الوقت الباقي */
  now: number;
  phase: DuelPhase;
  players: DuelPlayer[];
  scores: Record<string, number>;
  votes: Record<string, DuelGame>;
  game: DuelGame | null;
  /** كيف انختارت اللعبة */
  pickNote: string | null;
  round: number;
  rounds: number;
  endsAt: number | null;
  /** بداية الجولة (ساعة المدير). ضد دلّول ما فيه وقت، فـ endsAt يكون null وقت اللعب */
  roundAt?: number;
  /** للألعاب اللي بنفس الوقت: مين ثبّت جوابه */
  done: string[];
  pub: RoundPub | null;
  /** نقاط الجولة (بالكشف) */
  pts: Record<string, number> | null;
  rematch: string[];
  /** مين طلع من المباراة */
  left: string | null;
};

export type DuelAction =
  | { type: "vote"; game: DuelGame }
  | { type: "answer"; round: number; value: unknown }
  /** ضد دلّول (بدون وقت): «ما عرفتها» في الإيموجي وتوب ١٠ */
  | { type: "skip"; round: number }
  | { type: "rematch" };

export function newState(players: DuelPlayer[], now: number): DuelState {
  return {
    seq: 0,
    now,
    phase: "vote",
    players,
    scores: Object.fromEntries(players.map((p) => [p.id, 0])),
    votes: {},
    game: null,
    pickNote: null,
    round: 0,
    rounds: 0,
    endsAt: now + VOTE_MS,
    done: [],
    pub: null,
    pts: null,
    rematch: [],
    left: null,
  };
}

/** نتيجة التصويت حسب القواعد: نفس اللعبة، أو وحدة من الثنتين، أو اللي انختارت، أو عشوائي */
export function resolveVote(votes: Record<string, DuelGame>): { game: DuelGame; note: string } {
  const picked = [...new Set(Object.values(votes))];
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const count = Object.keys(votes).length;
  if (picked.length === 1 && count >= 2) return { game: picked[0], note: "اخترتوا نفس اللعبة 🤝" };
  if (picked.length === 2) return { game: pick(picked), note: "كل واحد اختار لعبة، ودلّول اختار من الثنتين 🎲" };
  if (picked.length === 1) return { game: picked[0], note: "بنلعب اللعبة اللي اخترتها 👆" };
  return { game: pick(DUEL_GAMES.filter((g) => !g.adminOnly)).kind, note: "محد اختار، فدلّول اختار عشوائي 🎲" };
}

/** يجيب محتوى المباراة كله مرة وحدة */
export async function loadRounds(game: DuelGame): Promise<RoundItem[]> {
  const n = ROUNDS[game];
  if (game === "fastest") {
    const cats = await fetchCategories();
    const label = (id: string) => {
      const c = cats.find((x) => x.id === id);
      return c ? `${c.emoji} ${c.name}` : "";
    };
    const picks = shuffled(cats).slice(0, n);
    while (picks.length < n && cats.length) picks.push(cats[picks.length % cats.length]);
    const qs = (await Promise.all(picks.map((c) => fetchQuestions(c.id, 1)))).flat().slice(0, n);
    markSeen(qs.map((q) => q.id));
    return qs.map((q) => {
      const options = shuffledOptions(q);
      return {
        id: q.id,
        pub: { kind: "fastest", category: label(q.category), question: q.question, image: q.image_url, options },
        secret: { kind: "fastest", correct: options.indexOf(q.answer) },
      };
    });
  }
  if (game === "guess") {
    const qs = await loadGuessQuestions(n, ["saudi", "gulf", "world"]);
    return qs.map((q) => ({
      id: q.id,
      pub: { kind: "guess", question: q.question, note: q.note ?? null, unit: q.unit },
      secret: { kind: "guess", answer: Number(q.answer), explanation: q.explanation ?? null },
    }));
  }
  if (game === "geo") {
    const ps = await loadGeoPlaces(n, ["saudi", "gulf", "world"]);
    return ps.map((p) => ({
      id: p.id,
      pub: { kind: "geo", image: p.image_url, credit: p.credit ?? null, map: (p.mode ?? "saudi") as MapId },
      secret: { kind: "geo", answer: { lat: p.lat, lng: p.lng, place: p.place } },
    }));
  }
  if (game === "emoji") {
    return shuffled(EMOJI_PUZZLES)
      .slice(0, n)
      .map((p) => ({
        id: p.id,
        pub: { kind: "emoji", emoji: p.emoji, cat: EMOJI_CATS[p.cat], shape: answerShape(p.answers[0]), hint: null, solved: {} },
        secret: { kind: "emoji", answers: p.answers },
      }));
  }
  if (game === "color") {
    return Array.from({ length: n }, (_, i) => ({
      id: `c${i}`,
      pub: { kind: "color", target: randomColor() },
      secret: { kind: "color" },
    }));
  }
  if (game === "uno") {
    // الطاولة تنبني مع بداية الجولة (تحتاج اللاعبين)
    const t = new UnoTable(["a", "b"], 0, UNO_RULES, () => "");
    return [{ id: "uno", pub: unoPub(t), secret: { kind: "uno" } }];
  }
  return pickLists(n).map((l) => ({
    id: l.id,
    pub: {
      kind: "top10",
      title: l.title,
      note: l.note ?? null,
      size: l.answers.length,
      slots: l.answers.map(() => null),
      by: l.answers.map(() => null),
      turn: null,
      strikes: {},
      last: null,
    },
    secret: { kind: "top10", answers: l.answers },
  }));
}

/** نقاط الجولة للألعاب اللي بنفس الوقت (توب ١٠ تنحسب مع كل جواب) */
export function scoreRound(pub: RoundPub, secret: RoundSecret, answers: Record<string, unknown>, ids: string[]): {
  pts: Record<string, number>;
  pub: RoundPub;
} {
  const pts: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  if (pub.kind === "fastest" && secret.kind === "fastest") {
    const picks: Record<string, { opt: number; ms: number } | null> = {};
    for (const id of ids) {
      const a = answers[id] as { opt: number; ms: number } | undefined;
      picks[id] = a ?? null;
      if (a && a.opt === secret.correct) pts[id] = Math.round(1000 - 500 * Math.min(1, a.ms / ROUND_MS.fastest));
    }
    return { pts, pub: { ...pub, correct: secret.correct, picks } };
  }
  if (pub.kind === "guess" && secret.kind === "guess") {
    const guesses: Record<string, number | null> = {};
    for (const id of ids) {
      const g = answers[id] as number | undefined;
      guesses[id] = typeof g === "number" ? g : null;
      if (typeof g === "number") pts[id] = guessScore(g, secret.answer);
    }
    return { pts, pub: { ...pub, answer: secret.answer, explanation: secret.explanation, guesses } };
  }
  if (pub.kind === "geo" && secret.kind === "geo") {
    const M = mapOf(pub.map);
    const guesses: Record<string, LatLng | null> = {};
    const km: Record<string, number | null> = {};
    for (const id of ids) {
      const g = answers[id] as LatLng | undefined;
      guesses[id] = g ?? null;
      km[id] = g ? distanceKm(g, secret.answer) : null;
      if (g) pts[id] = Math.round(geoScore(km[id]!, M) * 100);
    }
    return { pts, pub: { ...pub, answer: secret.answer, guesses, km } };
  }
  if (pub.kind === "emoji" && secret.kind === "emoji") {
    for (const [id, place] of Object.entries(pub.solved)) pts[id] = emojiPoints(place);
    return { pts, pub: { ...pub, answer: secret.answers[0] } };
  }
  if (pub.kind === "color") {
    const guesses: Record<string, Hsb | null> = {};
    for (const id of ids) {
      const g = answers[id] as Hsb | undefined;
      guesses[id] = g ?? null;
      if (g) pts[id] = Math.round(colorScore(pub.target, g) * 100);
    }
    return { pts, pub: { ...pub, guesses } };
  }
  if (pub.kind === "top10" && secret.kind === "top10") {
    for (let i = 0; i < pub.by.length; i++) {
      const id = pub.by[i];
      if (id) pts[id] = (pts[id] ?? 0) + slotPoints(i, pub.size);
    }
    return { pts, pub: { ...pub, turn: null, all: secret.answers.map((a) => a[0]) } };
  }
  if (pub.kind === "uno") {
    const handPts: Record<string, number> = {};
    for (const id of ids) handPts[id] = (pub.hands[id] ?? []).reduce((a, c) => a + (c.kind === "num" ? (c.n ?? 0) : c.kind === "wild" || c.kind === "wild4" ? 50 : 20), 0);
    const total = Object.values(handPts).reduce((a, b) => a + b, 0);
    // الفايز ياخذ نقاط أوراق خصمه، ولو محد خلّص (مستحيل تقريباً) اللي أوراقه أقل
    const winner = pub.winner ?? [...ids].sort((a, b) => handPts[a] - handPts[b])[0];
    pts[winner] = total;
    return { pts, pub: { ...pub, turn: null, winner, handPts } };
  }
  return { pts, pub };
}

/** حالة الطاولة للإرسال */
export function unoPub(t: UnoTable): RoundPub {
  return {
    kind: "uno",
    top: t.top,
    color: t.color,
    turn: t.winner ? null : t.turn,
    pending: t.pending,
    counts: Object.fromEntries(t.order.map((id) => [id, t.hands[id]?.length ?? 0])),
    hands: structuredClone(t.hands),
    drew: t.drew,
    drawn: t.drawn,
    last: t.last,
    exposed: t.exposed,
    called: [...t.called],
    pile: t.deck.length,
    winner: t.winner,
  };
}

/** حركة دلّول بأونو: يقفط، يلعب، يسحب، أو يخلّي الورقة اللي سحبها */
export function botUno(level: BotLevel, t: UnoTable, botId: string, humanId: string): Record<string, unknown> {
  if (t.exposed === humanId && Math.random() < byLevel(level, 0.3, 0.65, 0.95)) return { act: "catch", target: humanId };
  const hand = t.hands[botId] ?? [];
  const bestColor = (skip: string) =>
    level === 1 ? UNO_COLORS[Math.floor(Math.random() * 4)] : [...UNO_COLORS].sort((a, b) => hand.filter((h) => h.id !== skip && h.color === b).length - hand.filter((h) => h.id !== skip && h.color === a).length)[0];
  const willCall = () => hand.length === 2 && Math.random() < byLevel(level, 0.6, 0.85, 1);
  if (t.drew === botId && t.drawn) {
    if (level === 1 && Math.random() < 0.3) return { act: "keep" };
    const card = hand.find((c) => c.id === t.drawn);
    return { act: "play", card: t.drawn, color: card && (card.kind === "wild" || card.kind === "wild4") ? bestColor(card.id) : null, call: willCall() };
  }
  const pick = botPick(hand, t.top, t.color, t.pending, t.rules.stacking, level, t.hands[humanId]?.length ?? 7);
  if (!pick) return { act: "draw" };
  return { act: "play", card: pick.card.id, color: pick.color, call: willCall() };
}

/** إيموجي: هل الجواب صح؟ */
export const emojiRight = (text: string, secret: RoundSecret) => secret.kind === "emoji" && matches(text, secret.answers);

/** توب ١٠: وين ينحط الجواب؟ (-1 غلط) */
export const top10Slot = (text: string, secret: RoundSecret) => (secret.kind === "top10" ? matchGuess(text, secret.answers) : -1);

// ───────────────────────────── دلّول ─────────────────────────────

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const gauss = () => {
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const byLevel = <T,>(level: BotLevel, easy: T, mid: T, hard: T) => (level === 1 ? easy : level === 2 ? mid : hard);

/** متى يجاوب دلّول ووش يجاوب (للألعاب اللي بنفس الوقت). null = ما يجاوب */
export function botPlan(level: BotLevel, item: RoundItem): { afterMs: number; value: unknown } | null {
  const { pub, secret } = item;
  if (pub.kind === "fastest" && secret.kind === "fastest") {
    const afterMs = 1000 * byLevel(level, rand(5, 12), rand(3, 9), rand(2, 6));
    const right = Math.random() < byLevel(level, 0.45, 0.65, 0.85);
    const wrong = pub.options.map((_, i) => i).filter((i) => i !== secret.correct);
    const opt = right ? secret.correct : wrong[Math.floor(Math.random() * wrong.length)];
    return { afterMs, value: { opt, ms: afterMs } };
  }
  if (pub.kind === "guess" && secret.kind === "guess") {
    const sigma = byLevel(level, 0.7, 0.4, 0.18);
    const raw = secret.answer * Math.exp(gauss() * sigma);
    const digits = Math.max(0, Math.floor(Math.log10(Math.abs(raw) || 1)) - 1);
    const value = Math.round(raw / 10 ** digits) * 10 ** digits;
    return { afterMs: 1000 * byLevel(level, rand(8, 20), rand(6, 16), rand(4, 12)), value };
  }
  if (pub.kind === "geo" && secret.kind === "geo") {
    const M = mapOf(pub.map);
    const errKm = M.decay * byLevel(level, 2.2, 1.1, 0.45) * Math.abs(gauss()) + M.near;
    const bearing = Math.random() * 2 * Math.PI;
    const lat = secret.answer.lat + (errKm * Math.cos(bearing)) / 111;
    const lng = secret.answer.lng + (errKm * Math.sin(bearing)) / (111 * Math.cos((secret.answer.lat * Math.PI) / 180));
    return { afterMs: 1000 * byLevel(level, rand(10, 24), rand(7, 18), rand(5, 12)), value: { lat, lng } };
  }
  if (pub.kind === "emoji" && secret.kind === "emoji") {
    if (Math.random() > byLevel(level, 0.4, 0.65, 0.85)) return null;
    return { afterMs: 1000 * byLevel(level, rand(12, 28), rand(8, 22), rand(5, 15)), value: secret.answers[0] };
  }
  if (pub.kind === "color") {
    const sd = byLevel(level, [35, 20], [20, 12], [9, 5]);
    const t = pub.target;
    const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
    const value: Hsb = {
      h: Math.round((t.h + gauss() * sd[0] + 360) % 360),
      s: clamp(t.s + gauss() * sd[1]),
      b: clamp(t.b + gauss() * sd[1]),
    };
    return { afterMs: COLOR_SHOW_MS + 1000 * rand(5, 14), value };
  }
  return null;
}

/** توب ١٠: دور دلّول */
export function botTop10(level: BotLevel, pub: RoundPub, secret: RoundSecret): { afterMs: number; text: string } {
  const afterMs = 1000 * rand(3, 8);
  if (pub.kind !== "top10" || secret.kind !== "top10") return { afterMs, text: "…" };
  const open = pub.slots.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
  if (open.length && Math.random() < byLevel(level, 0.45, 0.65, 0.85)) {
    const i = open[Math.floor(Math.random() * open.length)];
    return { afterMs, text: secret.answers[i][0] };
  }
  return { afterMs, text: "ما أدري 🤷" };
}

/** ردة فعل دلّول بعد الجولة (أحياناً) */
export function botReaction(botPts: number, otherPts: number): string | null {
  if (Math.random() > 0.45) return null;
  if (botPts > otherPts) return ["😎", "🔥", "😂"][Math.floor(Math.random() * 3)];
  if (botPts < otherPts) return ["👏", "😱"][Math.floor(Math.random() * 2)];
  return "🤝";
}

export const REACTIONS = ["😂", "👏", "😱", "🔥", "😎", "🤝"];
