/**
 * أونو قعدة: منطق الأوراق والقوانين (بدون واجهة).
 * الأوراق: ٤ ألوان × (٠ مرة، ١–٩ مرتين، ممنوع/عكس/+٢ مرتين) + ٤ ملوّنة + ٤ (+٤) = ١٠٨ ورقة.
 */

export type UnoColor = "r" | "y" | "g" | "b";
export type UnoKind = "num" | "skip" | "rev" | "draw2" | "wild" | "wild4";
export type UnoCard = { id: string; kind: UnoKind; color: UnoColor | null; n: number | null };

export const UNO_COLORS: UnoColor[] = ["r", "y", "g", "b"];
export const COLOR_NAMES: Record<UnoColor, string> = { r: "أحمر", y: "أصفر", g: "أخضر", b: "أزرق" };
export const COLOR_HEX: Record<UnoColor, string> = { r: "#D62839", y: "#F5B70A", g: "#3FA34D", b: "#2B6CB0" };
export const COLOR_DOT: Record<UnoColor, string> = { r: "🟥", y: "🟨", g: "🟩", b: "🟦" };

/** «ورقة وحدة»، «ورقتين»، «٣ أوراق» (٣–١٠)، «١١ ورقة» (١١ وفوق) */
export function cardsText(n: number): string {
  const ar = n.toLocaleString("ar-SA");
  if (n === 1) return "ورقة وحدة";
  if (n === 2) return "ورقتين";
  if (n >= 3 && n <= 10) return `${ar} أوراق`;
  return `${ar} ورقة`;
}

export function makeDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let i = 0;
  const add = (kind: UnoKind, color: UnoColor | null, n: number | null) => deck.push({ id: `c${i++}`, kind, color, n });
  for (const c of UNO_COLORS) {
    add("num", c, 0);
    for (let n = 1; n <= 9; n++) {
      add("num", c, n);
      add("num", c, n);
    }
    for (const k of ["skip", "rev", "draw2"] as const) {
      add(k, c, null);
      add(k, c, null);
    }
  }
  for (let k = 0; k < 4; k++) {
    add("wild", null, null);
    add("wild4", null, null);
  }
  return deck;
}

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** هل الورقة تنلعب فوق الورقة اللي على الكومة؟ */
export function canPlay(card: UnoCard, top: UnoCard, color: UnoColor, pending: number, stacking: boolean): boolean {
  if (pending > 0) {
    // عليه سحب: يقدر يرد بس لو التكديس شغّال
    if (!stacking) return false;
    if (card.kind === "wild4") return true;
    return card.kind === "draw2" && top.kind === "draw2";
  }
  if (card.kind === "wild" || card.kind === "wild4") return true;
  if (card.color === color) return true;
  if (card.kind === "num") return top.kind === "num" && top.n === card.n;
  return card.kind === top.kind;
}

/** نقاط الورقة اللي تبقى بيد الخسران: الرقم بقيمته، الحركة ٢٠، الملوّنة ٥٠ */
export function cardPoints(c: UnoCard): number {
  if (c.kind === "num") return c.n ?? 0;
  if (c.kind === "wild" || c.kind === "wild4") return 50;
  return 20;
}

/** نص الورقة للعرض المختصر */
export function cardLabel(c: UnoCard): string {
  const ar = (n: number) => n.toLocaleString("ar-SA");
  const col = c.color ? ` ${COLOR_NAMES[c.color]}` : "";
  switch (c.kind) {
    case "num":
      return `${ar(c.n ?? 0)}${col}`;
    case "skip":
      return `ممنوع${col}`;
    case "rev":
      return `عكس${col}`;
    case "draw2":
      return `+٢${col}`;
    case "wild":
      return "ملوّنة";
    case "wild4":
      return "+٤ ملوّنة";
  }
}

/** ترتيب اليد في الجوال: حسب اللون ثم النوع ثم الرقم */
export function sortHand(hand: UnoCard[]): UnoCard[] {
  const ci = (c: UnoCard) => (c.color ? UNO_COLORS.indexOf(c.color) : 9);
  const ki = (c: UnoCard) => ["num", "skip", "rev", "draw2", "wild", "wild4"].indexOf(c.kind);
  return [...hand].sort((a, b) => ci(a) - ci(b) || ki(a) - ki(b) || (a.n ?? 0) - (b.n ?? 0));
}

/** دلّول (لـ١ ضد ١): يختار ورقة يلعبها، أو null = يسحب */
export function botPick(
  hand: UnoCard[],
  top: UnoCard,
  color: UnoColor,
  pending: number,
  stacking: boolean,
  level: 1 | 2 | 3,
  oppCount: number,
): { card: UnoCard; color: UnoColor | null } | null {
  const ok = hand.filter((c) => canPlay(c, top, color, pending, stacking));
  if (!ok.length) return null;
  // السهل أحياناً ينسى إنه يقدر يلعب
  if (level === 1 && Math.random() < 0.2 && pending === 0) return null;
  const score = (c: UnoCard) => {
    let s = 0;
    if (c.kind === "num") s += 10 + (c.n ?? 0);
    if (c.kind === "skip" || c.kind === "rev") s += level >= 2 && oppCount <= 2 ? 40 : 20;
    if (c.kind === "draw2") s += level >= 2 && oppCount <= 3 ? 45 : 22;
    // الملوّنة يخليها للأخير (إلا الصعب لو الخصم قرّب يخلّص)
    if (c.kind === "wild") s += 2;
    if (c.kind === "wild4") s += level === 3 && oppCount <= 2 ? 60 : 1;
    // يحب يتخلّص من اللون اللي عنده منه أكثر
    if (c.color) s += hand.filter((h) => h.color === c.color).length * (level === 3 ? 3 : 1);
    return s + Math.random() * (level === 1 ? 30 : level === 2 ? 8 : 2);
  };
  const card = [...ok].sort((a, b) => score(b) - score(a))[0];
  let pick: UnoColor | null = null;
  if (card.kind === "wild" || card.kind === "wild4") {
    const counts = UNO_COLORS.map((c) => [c, hand.filter((h) => h.id !== card.id && h.color === c).length] as const);
    pick = level === 1 ? UNO_COLORS[Math.floor(Math.random() * 4)] : [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }
  return { card, color: pick };
}

// ───────────────────────────── الطاولة ─────────────────────────────

export type UnoRules = { stacking: boolean; drawUntil: boolean; callOn: boolean };
export type UnoLast = { by: string; text: string; card: UnoCard | null; seq: number };


/**
 * طاولة جولة وحدة: الكومة والأيادي والدور. تستخدمها الشاشة و١ ضد ١.
 * كل دالة ترجع true لو تغيّر شي. turnSeq يزيد كل ما انتقل الدور (عشان العدّاد يبدأ من جديد).
 */
export class UnoTable {
  order: string[];
  dir: 1 | -1 = 1;
  turn: string;
  hands: Record<string, UnoCard[]> = {};
  deck: UnoCard[];
  discard: UnoCard[];
  color: UnoColor;
  pending = 0;
  drew: string | null = null;
  drawn: string | null = null;
  last: UnoLast | null = null;
  seq: number;
  exposed: string | null = null;
  called: string[] = [];
  winner: string | null = null;
  turnSeq = 0;

  constructor(
    order: string[],
    starter: number,
    readonly rules: UnoRules,
    readonly nameOf: (id: string) => string,
    seq = 0,
    handSize = 7,
  ) {
    this.order = order;
    this.seq = seq;
    let deck = shuffle(makeDeck());
    for (const id of order) this.hands[id] = deck.splice(0, handSize);
    // أول ورقة على الكومة: رقم (الحركات ترجع تحت)
    let first = deck.pop()!;
    while (first.kind !== "num") {
      deck = [first, ...deck];
      first = deck.pop()!;
    }
    this.deck = deck;
    this.discard = [first];
    this.color = first.color!;
    this.turn = order[starter % order.length];
  }

  get top(): UnoCard {
    return this.discard[this.discard.length - 1];
  }

  private say(by: string, text: string, card: UnoCard | null = null) {
    this.seq += 1;
    this.last = { by, text, card, seq: this.seq };
  }

  /** يسحب من الكومة، ولو خلصت نخلط الأوراق اللي تحت ورقة الكومة */
  private take(id: string, n: number): UnoCard[] {
    const got: UnoCard[] = [];
    for (let i = 0; i < n; i++) {
      if (!this.deck.length) {
        const top = this.discard.pop()!;
        this.deck = shuffle(this.discard);
        this.discard = [top];
        if (!this.deck.length) break;
      }
      got.push(this.deck.pop()!);
    }
    this.hands[id] = [...(this.hands[id] ?? []), ...got];
    if (this.hands[id].length > 1) this.called = this.called.filter((x) => x !== id);
    return got;
  }

  nextId(from: string, steps = 1): string {
    const n = this.order.length;
    const i = this.order.indexOf(from);
    return this.order[(((i + this.dir * steps) % n) + n) % n];
  }

  private pass(steps = 1) {
    this.turn = this.nextId(this.turn, steps);
    this.drew = null;
    this.drawn = null;
    this.turnSeq += 1;
  }

  canPlayCard(id: string, card: UnoCard): boolean {
    if (this.winner || this.turn !== id) return false;
    if (this.drew === id && this.drawn !== card.id) return false;
    return canPlay(card, this.top, this.color, this.pending, this.rules.stacking);
  }

  /** اللي عليه الدور يسحب (أو يسحب العقوبة المكدّسة). auto = من الوقت: ما يوقف يقرر */
  draw(id: string, auto = false): boolean {
    if (this.winner || this.turn !== id) return false;
    this.closeWindow(id);
    if (this.pending > 0) {
      const n = this.pending;
      this.take(id, n);
      this.pending = 0;
      this.say(id, `سحب ${cardsText(n)} 😬`);
      this.pass();
      return true;
    }
    if (this.drew) {
      if (!auto) return false;
      this.say(id, "خلّى الورقة اللي سحبها");
      this.pass();
      return true;
    }
    let got = 0;
    let playable: UnoCard | null = null;
    do {
      const one = this.take(id, 1);
      if (!one.length) break;
      got += 1;
      if (canPlay(one[0], this.top, this.color, 0, this.rules.stacking)) playable = one[0];
    } while (this.rules.drawUntil && !playable && !auto);
    this.say(id, got === 1 ? "سحب ورقة" : `سحب ${cardsText(got)}`);
    if (playable && !auto) {
      this.drew = id;
      this.drawn = playable.id;
    } else this.pass();
    return true;
  }

  keep(id: string): boolean {
    if (this.winner || this.turn !== id || this.drew !== id) return false;
    this.say(id, "سحب وخلّى الورقة");
    this.pass();
    return true;
  }

  /** اللي قبله ما قفطه أحد: انتهت فرصتهم */
  private closeWindow(actor: string) {
    if (this.exposed && this.exposed !== actor) this.exposed = null;
  }

  play(id: string, cardId: string, chosen: UnoColor | null | undefined, call: boolean): boolean {
    const hand = this.hands[id] ?? [];
    const card = hand.find((c) => c.id === cardId);
    if (!card || !this.canPlayCard(id, card)) return false;
    const wild = card.kind === "wild" || card.kind === "wild4";
    if (wild && (!chosen || !UNO_COLORS.includes(chosen))) return false;
    this.closeWindow(id);
    this.hands[id] = hand.filter((c) => c.id !== cardId);
    this.discard.push(card);
    this.color = wild ? chosen! : card.color!;
    let text = `لعب ${cardLabel(card)}`;
    if (wild) text += ` واختار ${COLOR_NAMES[this.color]}`;

    if (!this.hands[id].length) {
      this.say(id, `${text} وخلّص! 🎉`, card);
      this.winner = id;
      this.drew = null;
      this.exposed = null;
      return true;
    }
    if (this.hands[id].length === 1 && this.rules.callOn) {
      if (call) {
        this.called = [...this.called.filter((x) => x !== id), id];
        text += " · باقي وحدة! ☝️";
      } else this.exposed = id;
    }
    const two = this.order.length === 2;
    if (card.kind === "skip") {
      this.say(id, `${text} · ${this.nameOf(this.nextId(id))} انمنع 🚫`, card);
      this.pass(2);
    } else if (card.kind === "rev") {
      this.dir = this.dir === 1 ? -1 : 1;
      this.say(id, two ? `${text} · ودوره مرة ثانية 🔄` : `${text} · الدور انعكس 🔄`, card);
      this.pass(two ? 2 : 1);
    } else if (card.kind === "draw2" || card.kind === "wild4") {
      const n = card.kind === "draw2" ? 2 : 4;
      const victim = this.nextId(id);
      if (this.rules.stacking) {
        this.pending += n;
        this.say(id, `${text} · على ${this.nameOf(victim)} يسحب ${cardsText(this.pending)}`, card);
        this.pass();
      } else {
        this.take(victim, n);
        this.say(id, `${text} · ${this.nameOf(victim)} يسحب ${cardsText(n)} ويتعدّاه الدور`, card);
        this.pass(2);
      }
    } else {
      this.say(id, text, card);
      this.pass();
    }
    return true;
  }

  callOne(id: string): boolean {
    if (this.winner || !this.rules.callOn || (this.hands[id]?.length ?? 0) !== 1) return false;
    if (!this.called.includes(id)) this.called = [...this.called, id];
    if (this.exposed === id) {
      this.exposed = null;
      this.say(id, "قال «باقي وحدة!» ☝️ قبل لا يقفطونه");
    }
    return true;
  }

  catchOne(from: string, target: string): boolean {
    if (this.winner || !this.rules.callOn || this.exposed !== target || from === target) return false;
    this.take(target, 2);
    this.exposed = null;
    this.say(from, `قفط ${this.nameOf(target)}! نسي «باقي وحدة» ويسحب ورقتين 😂`);
    return true;
  }

  /** خلص وقت الدور */
  timeout(): void {
    const who = this.turn;
    if (this.drew === who) {
      this.say(who, "خلص وقته وخلّى الورقة ⏱️");
      this.pass();
      return;
    }
    this.draw(who, true);
    if (this.last) this.last = { ...this.last, text: `خلص وقته ⏱️ ${this.last.text}` };
  }

  /** نقاط أوراق كل واحد (للفايز مجموع الباقين) */
  handPoints(): Record<string, number> {
    return Object.fromEntries(this.order.map((id) => [id, (this.hands[id] ?? []).reduce((s, c) => s + cardPoints(c), 0)]));
  }
}
