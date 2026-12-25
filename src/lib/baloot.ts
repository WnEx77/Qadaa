/**
 * بلوت: المنطق كله هنا (بدون واجهة) عشان المضيف يشغّله، والبوت يلعب منه.
 * أربعة مقاعد: ٠ و٢ فريق «a»، و١ و٣ فريق «b». الدور يمشي ٠ ← ١ ← ٢ ← ٣ (عكس عقارب الساعة على الطاولة)
 */

export type Suit = "S" | "H" | "D" | "C";
export type Rank = "7" | "8" | "9" | "10" | "J" | "Q" | "K" | "A";
/** ورقة مثل "AS" أو "10H" */
export type Card = string;
export type Side = "a" | "b";

export const SUITS: Suit[] = ["S", "H", "C", "D"];
export const RANKS: Rank[] = ["7", "8", "9", "10", "J", "Q", "K", "A"];
export const SUIT_SYM: Record<Suit, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };
export const SUIT_NAME: Record<Suit, string> = { S: "سبيت", H: "هاس", D: "ديمن", C: "شريا" };
export const RED: Record<Suit, boolean> = { S: false, H: true, D: true, C: false };

export const rankOf = (c: Card) => c.slice(0, -1) as Rank;
export const suitOf = (c: Card) => c.slice(-1) as Suit;
export const sideOf = (seat: number): Side => (seat % 2 === 0 ? "a" : "b");
export const other = (s: Side): Side => (s === "a" ? "b" : "a");
export const next = (seat: number) => (seat + 1) % 4;

/** القوة من الأضعف للأقوى */
const SUN_ORDER: Rank[] = ["7", "8", "9", "J", "Q", "K", "10", "A"];
const TRUMP_ORDER: Rank[] = ["7", "8", "Q", "K", "10", "A", "9", "J"];
const SUN_PTS: Partial<Record<Rank, number>> = { A: 11, "10": 10, K: 4, Q: 3, J: 2 };
const TRUMP_PTS: Partial<Record<Rank, number>> = { J: 20, "9": 14, A: 11, "10": 10, K: 4, Q: 3 };

export type Contract = { type: "sun" | "hokm"; trump: Suit | null; buyer: number };

export const isTrump = (c: Card, k: Contract | null) => !!k && k.type === "hokm" && suitOf(c) === k.trump;
export const cardPts = (c: Card, k: Contract | null) => ((isTrump(c, k) ? TRUMP_PTS : SUN_PTS)[rankOf(c)] ?? 0);
const power = (c: Card, k: Contract | null) => (isTrump(c, k) ? TRUMP_ORDER : SUN_ORDER).indexOf(rankOf(c));

export type Play = { seat: number; card: Card };

/** مين ماسك اللمّة لين الحين */
export function trickWinner(trick: Play[], k: Contract | null): Play | null {
  if (!trick.length) return null;
  const led = suitOf(trick[0].card);
  let best = trick[0];
  for (const p of trick.slice(1)) {
    const bt = isTrump(best.card, k);
    const pt = isTrump(p.card, k);
    if (pt && !bt) best = p;
    else if (pt === bt && suitOf(p.card) === suitOf(best.card) && power(p.card, k) > power(best.card, k)) best = p;
    else if (!pt && !bt && suitOf(p.card) === led && suitOf(best.card) !== led) best = p;
  }
  return best;
}

/** الأوراق اللي ينفع تنلعب: تتبع النوع، وفي الحكم تقطع وتكبّر */
export function legalCards(hand: Card[], trick: Play[], k: Contract | null, seat: number): Card[] {
  if (!trick.length) return [...hand];
  const led = suitOf(trick[0].card);
  const follow = hand.filter((c) => suitOf(c) === led);
  const best = trickWinner(trick, k)!;
  if (follow.length) {
    if (k?.type === "hokm" && led === k.trump) {
      const higher = follow.filter((c) => power(c, k) > power(best.card, k));
      return higher.length ? higher : follow;
    }
    return follow;
  }
  if (!k || k.type === "sun") return [...hand];
  const trumps = hand.filter((c) => isTrump(c, k));
  if (!trumps.length) return [...hand];
  // خويك ماسك اللمّة: ما يلزمك تقطع
  if (best.seat === (seat + 2) % 4) return [...hand];
  if (isTrump(best.card, k)) {
    const over = trumps.filter((c) => power(c, k) > power(best.card, k));
    return over.length ? over : [...hand];
  }
  return trumps;
}

export function newDeck(): Card[] {
  const d: Card[] = [];
  for (const s of SUITS) for (const r of RANKS) d.push(`${r}${s}`);
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

/** ترتيب اليد: حسب النوع، وداخل النوع بالقوة */
export function sortHand(hand: Card[], k: Contract | null): Card[] {
  const order = k?.type === "hokm" && k.trump ? [k.trump, ...SUITS.filter((s) => s !== k.trump)] : SUITS;
  return [...hand].sort((x, y) => order.indexOf(suitOf(x)) - order.indexOf(suitOf(y)) || power(y, k) - power(x, k));
}

/* ───────────────────────── المشاريع ───────────────────────── */

export type Project = { seat: number; name: string; pts: number; tier: number; top: number; cards: Card[] };
const SEQ_INDEX = (c: Card) => RANKS.indexOf(rankOf(c));

/** مشاريع يد وحدة (بعد ما تكتمل ٨ أوراق) */
export function findProjects(hand: Card[], seat: number, k: Contract): Project[] {
  const sun = k.type === "sun";
  const out: Project[] = [];
  let left = [...hand];
  // أربع من نفس الرقم
  for (const r of ["A", "K", "Q", "J", "10"] as Rank[]) {
    const four = left.filter((c) => rankOf(c) === r);
    if (four.length !== 4) continue;
    if (r === "A" && sun) out.push({ seat, name: "أربعمية", pts: 40, tier: 4, top: 8, cards: four });
    else out.push({ seat, name: "مية", pts: sun ? 20 : 10, tier: 3, top: RANKS.indexOf(r), cards: four });
    left = left.filter((c) => rankOf(c) !== r);
  }
  // سرا (٣ ورا بعض)، خمسين (٤)، مية (٥ أو أكثر)
  for (const s of SUITS) {
    const idx = left.filter((c) => suitOf(c) === s).map(SEQ_INDEX).sort((a, b) => a - b);
    let i = 0;
    while (i < idx.length) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
      let len = j - i + 1;
      let topI = idx[j];
      const add = (n: number) => {
        const cards = Array.from({ length: n }, (_, t) => `${RANKS[topI - t]}${s}`);
        if (n >= 5) out.push({ seat, name: "مية", pts: sun ? 20 : 10, tier: 3, top: topI, cards });
        else if (n === 4) out.push({ seat, name: "خمسين", pts: sun ? 10 : 5, tier: 2, top: topI, cards });
        else out.push({ seat, name: "سرا", pts: sun ? 4 : 2, tier: 1, top: topI, cards });
      };
      while (len >= 3) {
        const n = len >= 8 ? 5 : len >= 5 ? Math.min(len, 5) : len;
        add(n);
        len -= n;
        topI -= n;
      }
      i = j + 1;
    }
  }
  return out;
}

/** أفضل مشروع: الأعلى درجة، وبعدها الأعلى ورقة */
const better = (x: Project, y: Project) => x.tier - y.tier || x.top - y.top;

/* ───────────────────────── الجولة ───────────────────────── */

export type BidMove = "hokm" | "sun" | "ashkal" | "pass" | `hokm-${Suit}`;
export type DoubleMove = "double" | "triple" | "four" | "coffee" | "nodouble";
export const BID_LABEL: Record<string, string> = {
  hokm: "حكم",
  sun: "صن",
  ashkal: "أشكل",
  pass: "بس",
  "hokm-S": "حكم ♠",
  "hokm-H": "حكم ♥",
  "hokm-D": "حكم ♦",
  "hokm-C": "حكم ♣",
  double: "دبل",
  triple: "ثري",
  four: "فور",
  coffee: "قهوة ☕",
  nodouble: "بدون",
};
export const MULT_NAME: Record<number, string> = { 1: "", 2: "دبل", 3: "ثري", 4: "فور" };

export type HandResult = {
  raw: Record<Side, number>;
  pts: Record<Side, number>;
  proj: Record<Side, number>;
  baloot: Record<Side, number>;
  total: Record<Side, number>;
  kaboot: Side | null;
  buyerLost: boolean;
  mult: number;
  coffee: boolean;
  /** فريق المشتري */
  buyer: Side;
  winner: Side;
};

export type Phase = "bid" | "double" | "play" | "done" | "redeal";

/** جولة وحدة (توزيعة) من بدايتها لين الحساب */
export class BalootHand {
  dealer: number;
  hands: Card[][];
  deck: Card[];
  flip: Card;
  phase: Phase = "bid";
  bidRound: 1 | 2 = 1;
  /** كم واحد تكلم في دورة الشراء الحالية */
  spoke = 0;
  turn: number;
  bids: (string | null)[] = [null, null, null, null];
  /** في الدورة: أحد قال حكم، والباقين يقدرون يقلبونه صن */
  pendingHokm: { seat: number; trump: Suit } | null = null;
  contract: Contract | null = null;
  mult = 1;
  coffee = false;
  /** في الدبل: آخر واحد دبّل من الخصوم (هو اللي يرد على الثري) */
  doubler: number | null = null;
  /** الدبل: مين عليه يقرر الحين، والسلسلة */
  dblStep: "double" | "triple" | "four" | "coffee" | null = null;
  dblAsked = 0;
  trick: Play[] = [];
  /** لمّة مكتملة تنتظر تنشال من الطاولة */
  full = false;
  lastTrick: { plays: Play[]; winner: number } | null = null;
  raw: Record<Side, number> = { a: 0, b: 0 };
  tricks: Record<Side, number> = { a: 0, b: 0 };
  trickNo = 0;
  projects: Project[] = [];
  projWinner: Side | null = null;
  projShown = false;
  /** المشاريع ما تنحسب إلا لو صاحبها أعلنها (بأول أكلة، قبل ما يلعب ورقته) */
  declared = [false, false, false, false];
  balootSeat: number | null = null;
  /** البلوت تنحسب بس لو صاحبها قالها */
  balootSaid = false;
  result: HandResult | null = null;
  seq = 0;
  log = "";

  constructor(dealer: number) {
    this.dealer = dealer;
    const d = newDeck();
    this.hands = [0, 1, 2, 3].map(() => d.splice(0, 5));
    this.flip = d.shift()!;
    this.deck = d;
    this.turn = next(dealer);
  }

  private bump(log?: string) {
    this.seq++;
    if (log !== undefined) this.log = log;
  }

  /** الخيارات المتاحة للي عليه الدور */
  bidOptions(seat: number): BidMove[] {
    if (this.phase !== "bid" || seat !== this.turn) return [];
    const opts: BidMove[] = [];
    if (this.bidRound === 1) {
      if (!this.pendingHokm) opts.push("hokm");
      opts.push("sun");
      // الثالث والرابع (الموزّع واللي قبله) يقدرون يقولون أشكل
      if (this.spoke >= 2) opts.push("ashkal");
    } else {
      if (!this.pendingHokm) for (const s of SUITS) if (s !== suitOf(this.flip)) opts.push(`hokm-${s}`);
      opts.push("sun");
    }
    opts.push("pass");
    return opts;
  }

  bid(seat: number, move: BidMove): boolean {
    if (!this.bidOptions(seat).includes(move)) return false;
    this.bids[seat] = BID_LABEL[move];
    if (move === "sun") return this.buy({ type: "sun", trump: null, buyer: seat }), true;
    if (move === "ashkal") return this.buy({ type: "sun", trump: null, buyer: (seat + 2) % 4 }), true;
    if (move === "hokm") this.pendingHokm = { seat, trump: suitOf(this.flip) };
    else if (move.startsWith("hokm-")) this.pendingHokm = { seat, trump: move.slice(5) as Suit };
    this.spoke++;
    if (this.spoke >= 4) {
      if (this.pendingHokm) return this.buy({ type: "hokm", trump: this.pendingHokm.trump, buyer: this.pendingHokm.seat }), true;
      if (this.bidRound === 1) {
        this.bidRound = 2;
        this.spoke = 0;
        this.bids = [null, null, null, null];
        this.turn = next(this.dealer);
        this.bump("محد شرا… الدورة الثانية");
        return true;
      }
      this.phase = "redeal";
      this.bump("محد شرا، نعيد التوزيع");
      return true;
    }
    this.turn = next(this.turn);
    this.bump();
    return true;
  }

  /** الشراء: المشتري ياخذ الورقة المكشوفة + ٢، والباقين ٣ */
  private buy(k: Contract) {
    this.contract = k;
    for (let i = 0; i < 4; i++) {
      const s = (k.buyer + i) % 4;
      if (s === k.buyer) this.hands[s].push(this.flip, ...this.deck.splice(0, 2));
      else this.hands[s].push(...this.deck.splice(0, 3));
    }
    // المشاريع والبلوت من اليد الكاملة
    this.projects = [0, 1, 2, 3].flatMap((s) => findProjects(this.hands[s], s, k));
    if (k.type === "hokm") {
      const t = k.trump!;
      const s = this.hands.findIndex((h) => h.includes(`K${t}`) && h.includes(`Q${t}`));
      this.balootSeat = s >= 0 ? s : null;
    }
    this.log = `${k.type === "sun" ? "صن" : `حكم ${SUIT_SYM[k.trump!]}`}`;
    this.dblStep = "double";
    this.dblAsked = 0;
    this.turn = (k.buyer + 1) % 4;
    if (!this.canDouble) this.startPlay();
    else this.phase = "double";
    this.bump();
  }

  /** الصن ما ينضرب دبل إلا لو فريق المشتري فوق ١٠٠ والخصم تحتها */
  scores: Record<Side, number> = { a: 0, b: 0 };
  get canDouble() {
    const k = this.contract!;
    if (k.type === "hokm") return true;
    const me = sideOf(k.buyer);
    return this.scores[me] > 100 && this.scores[other(me)] < 100;
  }

  doubleOptions(seat: number): DoubleMove[] {
    if (this.phase !== "double" || seat !== this.turn || !this.dblStep) return [];
    return [this.dblStep, "nodouble"];
  }

  double(seat: number, move: DoubleMove): boolean {
    if (!this.doubleOptions(seat).includes(move)) return false;
    const k = this.contract!;
    if (move === "nodouble") {
      // الخصم الأول ما دبّل: نسأل خويه. غير كذا نبدأ
      if (this.dblStep === "double" && this.dblAsked === 0) {
        this.dblAsked = 1;
        this.turn = (k.buyer + 3) % 4;
        this.bump();
        return true;
      }
      this.startPlay();
      this.bump();
      return true;
    }
    this.bids[seat] = BID_LABEL[move];
    if (move === "double") {
      this.mult = 2;
      this.doubler = seat;
      this.dblStep = "triple";
      this.turn = k.buyer;
    } else if (move === "triple") {
      this.mult = 3;
      this.dblStep = "four";
      this.turn = this.doubler!;
    } else if (move === "four") {
      this.mult = 4;
      this.dblStep = "coffee";
      this.turn = k.buyer;
    } else {
      this.coffee = true;
      this.startPlay();
    }
    this.bump(BID_LABEL[move]);
    return true;
  }

  private startPlay() {
    this.phase = "play";
    this.turn = next(this.dealer);
    this.dblStep = null;
  }

  /** المشاريع اللي يقدر يعلنها الحين */
  declarable(seat: number): Project[] {
    if (this.phase !== "play" || this.trickNo !== 0 || this.declared[seat] || this.trick.some((p) => p.seat === seat)) return [];
    return this.projects.filter((p) => p.seat === seat);
  }

  declare(seat: number): boolean {
    if (!this.declarable(seat).length) return false;
    this.declared[seat] = true;
    this.bump();
    return true;
  }

  canSayBaloot(seat: number) {
    return this.phase === "play" && this.balootSeat === seat && !this.balootSaid;
  }

  sayBaloot(seat: number): boolean {
    if (!this.canSayBaloot(seat)) return false;
    this.balootSaid = true;
    this.bump();
    return true;
  }

  /** المشاريع المعلنة بس */
  get shown() {
    return this.projects.filter((p) => this.declared[p.seat]);
  }

  legal(seat: number): Card[] {
    if (this.phase !== "play" || this.full || seat !== this.turn) return [];
    return legalCards(this.hands[seat], this.trick, this.contract, seat);
  }

  play(seat: number, card: Card): boolean {
    if (!this.legal(seat).includes(card)) return false;
    this.hands[seat] = this.hands[seat].filter((c) => c !== card);
    this.trick.push({ seat, card });
    if (this.trick.length === 4) this.full = true;
    else this.turn = next(this.turn);
    this.bump();
    return true;
  }

  /** نشيل اللمّة المكتملة: الفايز ياخذها ويبدأ اللي بعدها */
  collect() {
    if (!this.full) return;
    const k = this.contract!;
    const w = trickWinner(this.trick, k)!;
    const side = sideOf(w.seat);
    this.trickNo++;
    this.raw[side] += this.trick.reduce((a, p) => a + cardPts(p.card, k), 0) + (this.trickNo === 8 ? 10 : 0);
    this.tricks[side]++;
    this.lastTrick = { plays: this.trick, winner: w.seat };
    this.trick = [];
    this.full = false;
    this.turn = w.seat;
    // المشاريع تنكشف بعد أول لمّة
    if (this.trickNo === 1) {
      this.projShown = true;
      const list = this.shown;
      if (list.length) {
        const order = [0, 1, 2, 3].map((i) => (this.dealer + 1 + i) % 4);
        const best = [...list].sort((x, y) => better(y, x) || order.indexOf(x.seat) - order.indexOf(y.seat))[0];
        this.projWinner = sideOf(best.seat);
      }
    }
    if (this.trickNo === 8) this.score();
    this.bump();
  }

  private score() {
    const k = this.contract!;
    const sun = k.type === "sun";
    const buyer = sideOf(k.buyer);
    const def = other(buyer);
    const full = sun ? 26 : 16;
    const proj: Record<Side, number> = { a: 0, b: 0 };
    if (this.projWinner) proj[this.projWinner] = this.shown.filter((p) => sideOf(p.seat) === this.projWinner).reduce((a, p) => a + p.pts, 0);
    const baloot: Record<Side, number> = { a: 0, b: 0 };
    if (this.balootSeat !== null && this.balootSaid) baloot[sideOf(this.balootSeat)] = 2;
    const pts: Record<Side, number> = { a: 0, b: 0 };
    let kaboot: Side | null = null;
    if (this.tricks.a === 8) kaboot = "a";
    if (this.tricks.b === 8) kaboot = "b";
    if (kaboot) {
      pts[kaboot] = sun ? 44 : 25;
    } else {
      const b = sun ? Math.round((this.raw[buyer] * 2) / 10) : Math.floor((this.raw[buyer] + 4) / 10);
      pts[buyer] = b;
      pts[def] = full - b;
    }
    // المشتري لازم يكون أكثر من الخصم (بالأكلات والمشاريع)، وإلا تنقلب كلها للخصم
    const buyerLost = !kaboot ? pts[buyer] + proj[buyer] <= pts[def] + proj[def] : kaboot !== buyer;
    let winner: Side = buyerLost ? def : buyer;
    if (kaboot) winner = kaboot;
    const total: Record<Side, number> = { a: 0, b: 0 };
    if (this.mult > 1 || this.coffee) {
      // المدبّلة: الفايز ياخذ كل شي مضروب
      total[winner] = ((kaboot ? pts[winner] : full) + proj.a + proj.b) * this.mult;
    } else if (kaboot) {
      total[kaboot] = pts[kaboot] + proj[kaboot];
    } else if (buyerLost) {
      total[def] = full + proj.a + proj.b;
    } else {
      total.a = pts.a + proj.a;
      total.b = pts.b + proj.b;
    }
    total.a += baloot.a;
    total.b += baloot.b;
    this.result = { raw: { ...this.raw }, pts, proj, baloot, total, kaboot, buyerLost, mult: this.mult, coffee: this.coffee, buyer, winner };
    this.phase = "done";
  }
}

/* ───────────────────────── البوت (دلّول) ───────────────────────── */

function suitStrength(cards: Card[], s: Suit) {
  const mine = cards.filter((c) => suitOf(c) === s).map(rankOf);
  return (mine.includes("J") ? 4 : 0) + (mine.includes("9") ? 3 : 0) + (mine.includes("A") ? 1.5 : 0) + (mine.includes("10") ? 1 : 0) + mine.length;
}
function sunStrength(cards: Card[]) {
  const aces = cards.filter((c) => rankOf(c) === "A").length;
  const tens = cards.filter((c) => rankOf(c) === "10").length;
  return aces * 3 + tens * 1.5;
}

export function botBid(h: BalootHand, seat: number): BidMove {
  const opts = h.bidOptions(seat);
  const hand = h.hands[seat];
  if (opts.includes("sun") && sunStrength([...hand, h.flip]) >= 8) return "sun";
  if (opts.includes("hokm")) {
    const t = suitOf(h.flip);
    if (suitStrength([...hand, h.flip], t) >= 7) return "hokm";
  }
  const own = opts.filter((o) => o.startsWith("hokm-")) as BidMove[];
  let best: BidMove | null = null;
  let bestV = 0;
  for (const o of own) {
    const v = suitStrength(hand, o.slice(5) as Suit);
    if (v > bestV) [best, bestV] = [o, v];
  }
  if (best && bestV >= 7) return best;
  return "pass";
}

export function botDouble(h: BalootHand, seat: number): DoubleMove {
  const k = h.contract!;
  if (h.dblStep === "double" && k.type === "hokm") {
    const t = h.hands[seat].filter((c) => suitOf(c) === k.trump).map(rankOf);
    if (t.includes("J") && t.includes("9") && t.length >= 3) return "double";
  }
  return "nodouble";
}

export function botPlay(h: BalootHand, seat: number): Card {
  const k = h.contract!;
  const legal = h.legal(seat);
  const byPower = (cs: Card[]) => [...cs].sort((x, y) => power(x, k) - power(y, k) || cardPts(x, k) - cardPts(y, k));
  const cheapest = (cs: Card[]) => [...cs].sort((x, y) => cardPts(x, k) - cardPts(y, k) || power(x, k) - power(y, k))[0];
  if (!h.trick.length) {
    // يبدأ: إكة من نوع مو حكم، وإلا أرخص ورقة
    const ace = legal.find((c) => rankOf(c) === "A" && !isTrump(c, k));
    if (ace) return ace;
    if (k.type === "hokm" && legal.includes(`J${k.trump}`)) return `J${k.trump}`;
    return cheapest(legal.filter((c) => !isTrump(c, k)).length ? legal.filter((c) => !isTrump(c, k)) : legal);
  }
  const win = trickWinner(h.trick, k)!;
  if (win.seat === (seat + 2) % 4) {
    // خويه ماسكها: يعطيه نقاط بدون ما يضيّع حكم
    const plain = legal.filter((c) => !isTrump(c, k));
    const pool = plain.length ? plain : legal;
    const last = h.trick.length === 3;
    return last ? [...pool].sort((x, y) => cardPts(y, k) - cardPts(x, k))[0] : cheapest(pool);
  }
  const winners = legal.filter((c) => trickWinner([...h.trick, { seat, card: c }], k)!.seat === seat);
  if (winners.length) return byPower(winners)[0];
  return cheapest(legal);
}
