"use client";

import { authedPost } from "@/lib/firebase";

/** سجل اللعبة للوحة الإدارة: الشاشة تجمع الأحداث وترسلها كل كم ثانية */
export type LogEvent = {
  t: string;
  kind: "start" | "action" | "state" | "join" | "leave" | "end";
  player_id?: string;
  player_name?: string;
  data?: Record<string, unknown>;
};

type Who = { id: string; name: string; emoji?: string };

const MAX_EVENTS = 3000;
const MAX_DATA = 1200;
const MAX_STATE = 30_000;
/** المفاتيح اللي نلخّص فيها حالة اللعبة عشان نعرف متى تغيّرت الجولة أو السؤال */
const SUMMARY_KEYS = [
  "phase",
  "stage",
  "round",
  "rounds",
  "turn",
  "index",
  "question",
  "prompt",
  "word",
  "clue",
  "category",
  "teamScores",
  "scores",
];

function cut(v: unknown, max: number): unknown {
  if (typeof v === "string") return v.length > 300 ? v.slice(0, 300) + "…" : v;
  const s = JSON.stringify(v);
  if (s === undefined) return undefined;
  return s.length > max ? s.slice(0, max) + "…" : v;
}

function summarize(game: unknown): Record<string, unknown> | null {
  if (!game || typeof game !== "object") return null;
  const g = game as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of SUMMARY_KEYS) if (g[k] !== undefined && g[k] !== null) out[k] = cut(g[k], 600);
  return Object.keys(out).length ? out : null;
}

export class SessionLog {
  private id: number | null = null;
  private queue: LogEvent[] = [];
  private count = 0;
  private lastSummary = "";
  private state: unknown = null;
  private stateDirty = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private who = new Map<string, Who>();

  /** بداية لعبة جديدة: ننسى القديمة */
  begin(roster: Who[]) {
    this.id = null;
    this.queue = [];
    this.count = 0;
    this.lastSummary = "";
    this.state = null;
    this.stateDirty = false;
    this.who = new Map(roster.map((p) => [p.id, p]));
    if (!this.timer) this.timer = setInterval(() => void this.flush(), 5000);
  }

  /** السيرفر رجّع رقم اللعبة: نرسل اللي تجمّع */
  attach(id: number | null) {
    this.id = id;
    void this.flush();
  }

  get active() {
    return this.id !== null || this.queue.length > 0;
  }

  private push(e: Omit<LogEvent, "t">) {
    if (this.count >= MAX_EVENTS) return;
    this.count++;
    this.queue.push({ t: new Date().toISOString(), ...e });
  }

  see(p: Who) {
    this.who.set(p.id, p);
  }

  presence(kind: "join" | "leave", p: Who) {
    this.see(p);
    this.push({ kind, player_id: p.id, player_name: `${p.emoji ?? ""} ${p.name}`.trim() });
  }

  action(a: { type: string; from: string } & Record<string, unknown>) {
    const { from, type, ...rest } = a;
    const data: Record<string, unknown> = { type };
    for (const [k, v] of Object.entries(rest)) data[k] = cut(v, 300);
    // نترجم رقم الخيار لنصه، واللاعب المقصود لاسمه
    const q = (this.state as { question?: { options?: unknown[] } } | null)?.question;
    if (typeof a.option === "number" && Array.isArray(q?.options)) data.optionText = cut(q.options[a.option], 200);
    if (typeof a.target === "string" && this.who.has(a.target)) data.targetName = this.who.get(a.target)!.name;
    const s = JSON.stringify(data);
    const p = this.who.get(from);
    this.push({
      kind: "action",
      player_id: from,
      player_name: p ? `${p.emoji ?? ""} ${p.name}`.trim() : undefined,
      data: s.length > MAX_DATA ? { type, cut: s.slice(0, MAX_DATA) } : data,
    });
  }

  game(g: unknown) {
    if (g === null) return;
    this.state = g;
    this.stateDirty = true;
    const sum = summarize(g);
    const key = sum ? JSON.stringify(sum) : "";
    if (sum && key !== this.lastSummary) {
      this.lastSummary = key;
      this.push({ kind: "state", data: sum });
    }
  }

  /** نهاية اللعبة: نرسل كل شي مع النتيجة */
  end(outcome: "done" | "quit", results?: unknown) {
    this.push({ kind: "end", data: { outcome } });
    const id = this.id;
    void this.flush(results ?? null).finally(() => {
      if (this.id === id) this.id = null;
    });
  }

  async flush(results: unknown = null) {
    const id = this.id;
    if (!id) return;
    if (!this.queue.length && !this.stateDirty && !results) return;
    const events = this.queue.splice(0, 200);
    let state: unknown = undefined;
    if (this.stateDirty) {
      const s = JSON.stringify(this.state);
      state = s && s.length <= MAX_STATE ? this.state : summarize(this.state);
      this.stateDirty = false;
    }
    try {
      await authedPost("/api/session", { log: id, events, state, results });
    } catch {
      // لو فشل نرجّعها للطابور ونحاول بالدورة الجاية
      this.queue.unshift(...events);
      if (state !== undefined) this.stateDirty = true;
      return;
    }
    if (this.queue.length) void this.flush();
  }
}
