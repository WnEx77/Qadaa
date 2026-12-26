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
/** المفاتيح اللي تعني إن السؤال أو الجولة تغيّرت */
const CHANGE_KEYS = ["round", "index", "question", "prompt", "word", "clue", "category"];
/** وننسخ معها هذي عشان تبان بالسجل */
const SUMMARY_KEYS = [...CHANGE_KEYS, "rounds", "total", "teamScores", "scores"];

function cut(v: unknown, max: number): unknown {
  if (typeof v === "string") return v.length > 300 ? v.slice(0, 300) + "…" : v;
  const s = JSON.stringify(v);
  if (s === undefined) return undefined;
  return s.length > max ? s.slice(0, max) + "…" : v;
}

function pick(game: unknown, keys: string[]): Record<string, unknown> | null {
  if (!game || typeof game !== "object") return null;
  const g = game as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (g[k] !== undefined && g[k] !== null && g[k] !== "") out[k] = cut(g[k], 600);
  return Object.keys(out).length ? out : null;
}
const summarize = (g: unknown) => pick(g, SUMMARY_KEYS);
/** خيارات السؤال الحالي (لو اللعبة فيها خيارات) */
function optionsOf(g: unknown): unknown[] | null {
  const x = g as { options?: unknown; question?: { options?: unknown } } | null;
  if (Array.isArray(x?.options)) return x.options;
  if (Array.isArray(x?.question?.options)) return x.question.options;
  return null;
}

export class SessionLog {
  private id: number | null = null;
  private queue: LogEvent[] = [];
  private count = 0;
  private lastSummary = "";
  private lastResult = "";
  private lastCats = "";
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
    this.lastResult = "";
    this.lastCats = "";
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
    const opts = optionsOf(this.state);
    if (typeof a.option === "number" && opts) data.optionText = cut(opts[a.option], 200);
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
    const change = pick(g, CHANGE_KEYS);
    const key = change ? JSON.stringify(change) : "";
    if (change && key !== this.lastSummary) {
      this.lastSummary = key;
      this.push({ kind: "state", data: summarize(g) ?? change });
    }
    // فئات اللعبة كلها مرة وحدة (لوحة التحدي تختار فئاتها بالبداية): للتقرير الأسبوعي
    const cats = (g as { categories?: unknown }).categories;
    if (Array.isArray(cats) && cats.length) {
      const names = cats.map((c) => (c && typeof c === "object" ? `${(c as { emoji?: string }).emoji ?? ""} ${(c as { name?: string }).name ?? ""}`.trim() : String(c)));
      const ck = names.join("|");
      if (ck !== this.lastCats) {
        this.lastCats = ck;
        this.push({ kind: "state", data: { categories: names } });
      }
    }
    // نتيجة السؤال: الجواب الصح ونقاط الجولة (الألعاب اللي فيها خيارات)
    const x = g as { correctIndex?: unknown; roundPoints?: unknown; question?: unknown };
    if (typeof x.correctIndex === "number") {
      const rk = `${key}|${x.correctIndex}`;
      if (rk !== this.lastResult) {
        this.lastResult = rk;
        const opts = optionsOf(g);
        this.push({
          kind: "state",
          data: { result: true, answer: opts ? cut(opts[x.correctIndex], 200) : x.correctIndex, roundPoints: cut(x.roundPoints, 800) },
        });
      }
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
