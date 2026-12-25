import { GAME_TITLES, ar, type Results, type TeamId } from "@/lib/room";

/**
 * «السهرة»: ترتيب واحد لكل القعدة. كل لعبة تعطي «نقاط سهرة» حسب المركز
 * (مو نقاط اللعبة نفسها لأن كل لعبة لها مقياس)، وآخر الليل نطلّع البطل والألقاب.
 */
export type NightPlayer = {
  key: string;
  id?: string;
  name: string;
  emoji: string;
  points: number;
  games: number;
  wins: number;
  lasts: number;
  /** كم مرة فاز بكل لعبة */
  kinds: Record<string, number>;
};
export type NightGame = { kind: Results["kind"]; at: number; winners: string[] };
export type Night = { started: number; games: NightGame[]; players: Record<string, NightPlayer> };

/** اللي ينرسل للجوالات: الترتيب والألقاب بس */
export type NightSummary = {
  games: number;
  ranking: { key: string; id?: string; name: string; emoji: string; points: number; wins: number }[];
  titles: NightTitle[];
};
export type NightTitle = { key: string; emoji: string; title: string; why: string };

/** نقاط السهرة من ١ (الأخير) لين ٥ (الأول) */
export const TOP = 5;
export const BOTTOM = 1;
export const MIDDLE = 3;

/**
 * نقاط مركز من الأول للأخير، بخط مستقيم حسب عدد اللاعبين:
 * ٤ لاعبين = ٥، ٤، ٢، ١. ونفس الفكرة لكل الألعاب عشان ما فيه لعبة تعطي أكثر من غيرها.
 * rank يبدأ من ١ (والمتعادلين ياخذون نفس المركز).
 */
export function placePoints(rank: number, n: number) {
  return blockPoints(rank, rank, n);
}
/** فريق ياخذ المراكز من «from» لين «to»: كل واحد فيه ياخذ متوسط نقاطها */
function blockPoints(from: number, to: number, n: number) {
  if (n <= 1) return MIDDLE;
  const mid = (from + to) / 2;
  return Math.round(BOTTOM + ((TOP - BOTTOM) * (n - mid)) / (n - 1));
}

export const emptyNight = (): Night => ({ started: Date.now(), games: [], players: {} });

/** «٣ نقاط» و«١١ نقطة» و«مرتين» */
function count(n: number, one: string, two: string, few: string, many = one) {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${ar(n)} ${n >= 3 && n <= 10 ? few : many}`;
}
const times = (n: number) => count(n, "مرة", "مرتين", "مرات", "مرة");

const keyOf = (p: { id?: string; name: string; emoji: string }) => p.id ?? `${p.name}|${p.emoji}`;

function winnerTeam(r: Results): TeamId | "tie" | "none" {
  if (r.noWinner) return "none";
  if (r.winnerTeam) return r.winnerTeam;
  if (r.teamScores.a === r.teamScores.b) return "tie";
  return r.teamScores.a > r.teamScores.b ? "a" : "b";
}

/** نضيف نتيجة لعبة للسهرة ونرجّع سهرة جديدة (ما نعدّل القديمة) */
export function addResults(night: Night, r: Results): Night {
  const players = { ...night.players };
  const list = r.players.filter((p) => p.name);
  const winners: string[] = [];
  const touch = (p: Results["players"][number], points: number, win: boolean, last = false) => {
    const k = keyOf(p);
    const old = players[k] ?? { key: k, id: p.id, name: p.name, emoji: p.emoji, points: 0, games: 0, wins: 0, lasts: 0, kinds: {} };
    players[k] = {
      ...old,
      name: p.name,
      emoji: p.emoji,
      points: old.points + points,
      games: old.games + 1,
      wins: old.wins + (win ? 1 : 0),
      lasts: old.lasts + (last ? 1 : 0),
      kinds: win ? { ...old.kinds, [r.kind]: (old.kinds[r.kind] ?? 0) + 1 } : old.kinds,
    };
    if (win) winners.push(k);
  };

  const n = list.length;
  /** مجموعتين (فايزين وخاسرين): الفايزين ياخذون متوسط المراكز الأولى والخاسرين الباقي */
  const split = (won: (p: Results["players"][number]) => boolean) => {
    const w = list.filter(won);
    const l = list.filter((p) => !won(p));
    const wp = blockPoints(1, w.length, n);
    const lp = blockPoints(w.length + 1, n, n);
    for (const p of w) touch(p, wp, true);
    for (const p of l) touch(p, lp, false);
  };

  if (r.solo && r.kind === "mafia") {
    // المافيا: النقطة تعني فريقه فاز
    if (list.some((p) => p.score) && list.some((p) => !p.score)) split((p) => !!p.score);
    else for (const p of list) touch(p, MIDDLE, false);
  } else if (r.solo) {
    if (!list.some((p) => p.score > 0)) for (const p of list) touch(p, MIDDLE, false);
    else {
      // المتعادلين يتقاسمون المراكز اللي ياخذونها (مثلاً اثنين على الثاني = متوسط الثاني والثالث)،
      // واللي ما جابوا شي كلهم متعادلين على آخر المراكز
      const lastScore = Math.min(...list.map((q) => q.score));
      for (const p of list) {
        const key = Math.max(p.score, 0);
        const above = list.filter((q) => Math.max(q.score, 0) > key).length;
        const same = list.filter((q) => Math.max(q.score, 0) === key).length;
        const won = above === 0 && key > 0;
        touch(p, blockPoints(above + 1, above + same, n), won, n >= 3 && p.score === lastScore && above > 0);
      }
    }
  } else {
    const w = winnerTeam(r);
    if (w === "none" || w === "tie" || !list.some((p) => p.team === w) || list.every((p) => p.team === w))
      for (const p of list) touch(p, MIDDLE, false);
    else split((p) => p.team === w);
  }
  return { ...night, players, games: [...night.games, { kind: r.kind, at: Date.now(), winners }] };
}

export function ranking(night: Night): NightPlayer[] {
  return Object.values(night.players).sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name));
}

/** ألعاب السرعة والمعلومات والخداع: لكل مجموعة لقب */
const GROUPS: { kinds: Results["kind"][]; emoji: string; title: string }[] = [
  { kinds: ["fastest", "proverb", "emoji", "hive"], emoji: "⚡", title: "ملك السرعة" },
  { kinds: ["board", "top10", "guess", "geo", "letters", "trap"], emoji: "🧠", title: "العقل المدبّر" },
  { kinds: ["lies", "outsider", "mafia", "funny"], emoji: "🤥", title: "أكبر كذّاب" },
  { kinds: ["draw", "color", "wave", "taboo", "password", "codenames"], emoji: "🎨", title: "الفنّان" },
  { kinds: ["uno", "baloot"], emoji: "🃏", title: "ملك الورق" },
];

/** ألقاب آخر الليل: كل لقب لواحد، وما نكرر نفس الشخص لو فيه غيره يستاهل */
export function titles(night: Night): NightTitle[] {
  const all = ranking(night);
  if (!all.length || !night.games.length) return [];
  const out: NightTitle[] = [];
  const taken = new Set<string>();
  const give = (who: NightPlayer | undefined, emoji: string, title: string, why: string) => {
    if (!who) return;
    out.push({ key: who.key, emoji, title, why });
    taken.add(who.key);
  };
  const best = (score: (p: NightPlayer) => number, min = 1) => {
    const sorted = all.filter((p) => score(p) >= min).sort((a, b) => score(b) - score(a));
    return sorted.find((p) => !taken.has(p.key)) ?? sorted[0];
  };
  const champ = all[0];
  if (champ.points > 0 && (all.length === 1 || all[1].points < champ.points))
    give(champ, "👑", "بطل السهرة", `${count(champ.points, "نقطة وحدة", "نقطتين", "نقاط", "نقطة")} من ${count(champ.games, "لعبة وحدة", "لعبتين", "ألعاب", "لعبة")}`);
  for (const g of GROUPS) {
    const w = (p: NightPlayer) => g.kinds.reduce((n, k) => n + (p.kinds[k] ?? 0), 0);
    const p = best(w);
    if (p) {
      const n = w(p);
      const names = [...new Set(g.kinds.filter((k) => p.kinds[k]).map((k) => GAME_TITLES[k]))].join("، ");
      give(p, g.emoji, g.title, `فاز ${times(n)}: ${names}`);
    }
  }
  if (night.games.length >= 3) {
    const unlucky = best((p) => p.lasts, 2);
    if (unlucky) give(unlucky, "🍀", "الحظ ما خدمه", `جا الأخير ${times(unlucky.lasts)}`);
    // «ما فوّت ولا لعبة» بس لو فيه ناس فوّتوا
    if (all.some((p) => p.games < night.games.length)) {
      const loyal = all.find((p) => p.games === night.games.length && !taken.has(p.key));
      if (loyal) give(loyal, "🛋️", "ما فوّت ولا لعبة", `لعب كل الألعاب (${ar(loyal.games)})`);
    }
  }
  return out;
}

export function summarize(night: Night): NightSummary {
  return {
    games: night.games.length,
    ranking: ranking(night).map(({ key, id, name, emoji, points, wins }) => ({ key, id, name, emoji, points, wins })),
    titles: titles(night),
  };
}

/** مين متصدر السهرة: للشريط الصغير في اختيار اللعبة */
export function leader(night: Night): NightPlayer | null {
  const r = ranking(night);
  return r[0] && r[0].points > 0 ? r[0] : null;
}

