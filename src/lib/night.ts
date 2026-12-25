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

export const SOLO_POINTS = [5, 3, 2];
export const TEAM_WIN = 4;
export const TEAM_TIE = 2;
export const TAKE_PART = 1;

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

  if (r.solo) {
    // المافيا: النقطة تعني فريقه فاز
    if (r.kind === "mafia") for (const p of list) touch(p, p.score ? TEAM_WIN : TAKE_PART, !!p.score);
    else if (!list.some((p) => p.score > 0)) for (const p of list) touch(p, TAKE_PART, false);
    else {
      const scores = [...new Set(list.map((p) => p.score))].sort((a, b) => b - a);
      const lowest = scores[scores.length - 1];
      for (const p of list) {
        // اللي ما جاب ولا نقطة ياخذ نقطة المشاركة بس
        const place = p.score > 0 ? scores.indexOf(p.score) : -1;
        touch(p, place >= 0 ? (SOLO_POINTS[place] ?? TAKE_PART) : TAKE_PART, place === 0, list.length >= 3 && scores.length > 1 && p.score === lowest);
      }
    }
  } else {
    const w = winnerTeam(r);
    for (const p of list) {
      if (w === "none") touch(p, TAKE_PART, false);
      else if (w === "tie") touch(p, TEAM_TIE, false);
      else touch(p, p.team === w ? TEAM_WIN : TAKE_PART, p.team === w);
    }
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

