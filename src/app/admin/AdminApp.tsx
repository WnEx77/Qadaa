"use client";

import { ask, notifyError } from "@/components/Dialogs";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Dallool from "@/components/Dallool";
import { AccountChip } from "@/components/SignInGate";
import { authedPost, firebaseReady } from "@/lib/firebase";
import { GAME_TITLES, ar } from "@/lib/room";
import { QuestionsTab, UploadTab } from "./AdminQuestions";
import { HardTab, ReportsTab } from "./AdminHealth";
import PayTab from "./AdminPay";
import GamesTab from "./AdminGames";
import GuessTab from "./AdminGuess";
import PlacesTab from "./AdminPlaces";
import GeoTab from "./AdminGeo";
import WordsTab from "./AdminWords";
import PlayTab from "./AdminPlay";
import { BannerEditor } from "./AdminGames";
import { prettyPhone } from "@/lib/phone";

export type Category = {
  id: string;
  name: string;
  emoji: string;
  sort: number;
  active: boolean;
};
export type Stats = {
  categories: Category[];
  questions: {
    total: number;
    active: number;
    byCat: Record<
      string,
      { 1: number; 2: number; 3: number; inactive: number }
    >;
  };
  hosts: {
    total: number;
    new7: number;
    active7: number;
    list: {
      uid: string;
      email: string;
      name: string | null;
      photo: string | null;
      phone?: string | null;
      first_seen: string;
      last_seen: string;
      visits: number;
      games: number;
    }[];
  } | null;
  sessions: {
    total: number;
    last7: number;
    players: number;
    avgPlayers: number;
    byKind: Record<string, number>;
    daily: { date: string; games: number; players: number }[];
  } | null;
  feedback: {
    total: number;
    fresh: number;
    reports: number;
    suggestions: number;
    opinions: number;
  } | null;
};

export const admin = <T,>(action: string, body: Record<string, unknown> = {}) =>
  authedPost<T>("/api/admin", { action, ...body });

export const dateAr = (iso: string, withTime = false) =>
  new Date(iso).toLocaleString("ar-SA-u-ca-gregory", {
    day: "numeric",
    month: "short",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });

type Tab =
  | "overview"
  | "questions"
  | "reports"
  | "hard"
  | "upload"
  | "feedback"
  | "users"
  | "pay"
  | "games"
  | "banner"
  | "geo"
  | "words"
  | "guess"
  | "play"
  | "places";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "📊 نظرة عامة" },
  { id: "play", label: "🟢 اللعب الحين" },
  { id: "questions", label: "❓ الأسئلة" },
  { id: "reports", label: "🚩 المُبلّغ عنها" },
  { id: "hard", label: "🤯 محد يعرفها" },
  { id: "upload", label: "➕ إضافة ورفع" },
  { id: "feedback", label: "💬 الملاحظات" },
  { id: "users", label: "👤 المستخدمين" },
  { id: "games", label: "🎮 الألعاب" },
  { id: "banner", label: "📣 الإعلان" },
  { id: "words", label: "🔤 الكلمات" },
  { id: "geo", label: "🗺️ وين الصورة؟" },
  { id: "guess", label: "🔢 خمّنها" },
  { id: "places", label: "📍 أماكن الرياض" },
  { id: "pay", label: "💳 الدفع" },
];

export default function AdminApp() {
  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    admin<Stats>("stats")
      .then((s) => {
        setStats(s);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(reload, [reload]);

  if (!firebaseReady) {
    return (
      <Notice
        mood="sad"
        title="Firebase ما انربط للحين"
        body="لوحة الإدارة تشتغل بعد ما تضيف إعدادات Firebase في Vercel."
      />
    );
  }
  if (error && !stats) {
    return <Notice mood="sad" title="ما قدرنا نفتح اللوحة" body={error} />;
  }
  if (!stats) return <Notice mood="think" title="دلّول يجمع الأرقام…" />;

  return (
    <main className="flex min-h-dvh flex-col">
      <div className="shemagh h-3.5" />
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 p-4 md:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-display text-4xl text-shemagh"
            >
              قعدة
            </Link>
            <span className="rounded-full bg-coffee px-3 py-1 text-[15px] text-paper">
              لوحة الإدارة
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/host?lab=1"
              target="_blank"
              rel="noopener"
              className="rounded-[16px] bg-saffron px-5 py-2.5 font-bold text-coffee shadow-[0_4px_0_var(--color-saffron-dark)]"
            >
              🧪 جرّب الألعاب
            </a>
            <AccountChip />
          </div>
        </header>

        <nav
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="أقسام الإدارة"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-[16px] px-5 py-2.5 text-lg font-medium transition ${tab === t.id ? "bg-coffee text-paper" : "bg-white hover:bg-sand"}`}
            >
              {t.label}
              {t.id === "feedback" && stats.feedback?.fresh ? (
                <span className="ms-2 rounded-full bg-shemagh px-2 text-sm text-white">
                  {ar(stats.feedback.fresh)}
                </span>
              ) : null}
            </button>
          ))}
          <button
            type="button"
            onClick={reload}
            className="ms-auto rounded-[16px] bg-white px-4 py-2.5"
            title="تحديث الأرقام"
          >
            🔄
          </button>
        </nav>

        {tab === "overview" && <Overview stats={stats} />}
        {tab === "questions" && (
          <QuestionsTab categories={stats.categories} onChange={reload} />
        )}
        {tab === "reports" && (
          <ReportsTab categories={stats.categories} onChange={reload} />
        )}
        {tab === "hard" && (
          <HardTab categories={stats.categories} onChange={reload} />
        )}
        {tab === "upload" && (
          <UploadTab categories={stats.categories} onChange={reload} />
        )}
        {tab === "feedback" && <FeedbackTab onChange={reload} />}
        {tab === "users" && <UsersTab stats={stats} />}
        {tab === "pay" && <PayTab />}
        {tab === "games" && <GamesTab />}
        {tab === "guess" && <GuessTab />}
        {tab === "places" && <PlacesTab />}
        {tab === "banner" && <BannerEditor />}
        {tab === "words" && <WordsTab />}
        {tab === "geo" && <GeoTab />}
        {tab === "play" && <PlayTab />}
      </div>
    </main>
  );
}

function Notice({
  mood,
  title,
  body,
}: {
  mood: "sad" | "think";
  title: string;
  body?: string;
}) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="flex max-w-[480px] flex-col items-center gap-3 text-center">
        <Dallool mood={mood} className="h-[200px] w-[170px]" />
        <h1 className="font-display text-4xl">{title}</h1>
        {body && <p className="text-lg">{body}</p>}
        <div className="flex gap-4">
          <Link href="/">
            الرئيسية
          </Link>
          <AccountChip />
        </div>
      </div>
    </main>
  );
}

/* ———————— نظرة عامة ———————— */

function StatCard({
  label,
  value,
  sub,
  bg,
}: {
  label: string;
  value: string;
  sub?: string;
  bg: string;
}) {
  return (
    <div className={`flex flex-col gap-1 rounded-[24px] p-5 ${bg}`}>
      <span className="text-[15px] font-medium">{label}</span>
      <span className="font-display text-5xl leading-none">{value}</span>
      {sub && <span className="text-[15px] opacity-80">{sub}</span>}
    </div>
  );
}

const missing = "شغّل update-phase10.sql";

function Overview({ stats }: { stats: Stats }) {
  const { questions, hosts, sessions, feedback, categories } = stats;
  const maxDay = Math.max(1, ...(sessions?.daily.map((d) => d.games) ?? [1]));
  const kinds = Object.entries(sessions?.byKind ?? {}).sort(
    (a, b) => b[1] - a[1],
  );
  const maxKind = Math.max(1, ...kinds.map((k) => k[1]));

  return (
    <div className="anim-in flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="❓ الأسئلة المفعّلة"
          value={ar(questions.active)}
          sub={`${ar(questions.total - questions.active)} موقوفة – ${ar(categories.length)} فئات`}
          bg="bg-saffron"
        />
        <StatCard
          label="👤 أصحاب الشاشات"
          value={hosts ? ar(hosts.total) : "–"}
          sub={
            hosts
              ? `${ar(hosts.new7)} جدد و${ar(hosts.active7)} نشطين هالأسبوع`
              : missing
          }
          bg="bg-mint"
        />
        <StatCard
          label="🎮 الألعاب اللي انلعبت"
          value={sessions ? ar(sessions.total) : "–"}
          sub={
            sessions
              ? `${ar(sessions.last7)} هالأسبوع – متوسط ${ar(sessions.avgPlayers)} لاعبين`
              : missing
          }
          bg="bg-rose"
        />
        <StatCard
          label="💬 الملاحظات"
          value={feedback ? ar(feedback.total) : "–"}
          sub={
            feedback
              ? `${ar(feedback.fresh)} جديدة ما انقرت`
              : "جدول feedback مو موجود"
          }
          bg="bg-white"
        />
      </div>

      {sessions && (
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <section className="flex flex-col gap-3 rounded-[24px] bg-white p-5">
            <h2 className="font-display text-2xl">الألعاب آخر ١٤ يوم</h2>
            <div
              className="flex h-[180px] items-end gap-1.5"
              role="img"
              aria-label="عدد الألعاب كل يوم آخر ١٤ يوم"
            >
              {sessions.daily.map((d) => (
                <div
                  key={d.date}
                  className="flex flex-1 flex-col items-center gap-1"
                  title={`${d.date}: ${d.games} لعبة، ${d.players} لاعب`}
                >
                  <span className="text-xs">{d.games ? ar(d.games) : ""}</span>
                  <div
                    className="w-full rounded-t-md bg-shemagh"
                    style={{
                      height: `${(d.games / maxDay) * 140}px`,
                      minHeight: d.games ? 4 : 1,
                    }}
                  />
                  <span className="text-[11px] opacity-70">
                    {ar(Number(d.date.slice(8)))}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-sm opacity-70">
              مجموع اللاعبين اللي دخلوا كل الألعاب: {ar(sessions.players)}
            </p>
          </section>
          <section className="flex flex-col gap-3 rounded-[24px] bg-white p-5">
            <h2 className="font-display text-2xl">أكثر الألعاب لعباً</h2>
            {kinds.length === 0 && (
              <p className="opacity-70">ما انلعب شي للحين.</p>
            )}
            {kinds.map(([k, n]) => (
              <div key={k} className="flex flex-col gap-1">
                <span className="flex justify-between text-[15px]">
                  <span>{GAME_TITLES[k as keyof typeof GAME_TITLES] ?? k}</span>
                  <span className="font-bold">{ar(n)}</span>
                </span>
                <div className="h-2.5 rounded-full bg-sand">
                  <div
                    className="h-full rounded-full bg-saffron"
                    style={{ width: `${(n / maxKind) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      <section className="flex flex-col gap-3 rounded-[24px] bg-white p-5">
        <h2 className="font-display text-2xl">الأسئلة حسب الفئة</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-start text-[15px]">
            <thead>
              <tr className="border-b-2 border-sand text-start">
                <th className="py-2 text-start">الفئة</th>
                <th className="text-center">سهل</th>
                <th className="text-center">متوسط</th>
                <th className="text-center">صعب</th>
                <th className="text-center">المجموع</th>
                <th className="text-center">موقوفة</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => {
                const b = questions.byCat[c.id] ?? {
                  1: 0,
                  2: 0,
                  3: 0,
                  inactive: 0,
                };
                const low = (n: number) =>
                  n < 20 ? "font-bold text-shemagh" : "";
                return (
                  <tr
                    key={c.id}
                    className={`border-b border-sand/60 ${c.active ? "" : "opacity-50"}`}
                  >
                    <td className="py-2">
                      {c.emoji} {c.name}{" "}
                      <span className="text-xs opacity-60" dir="ltr">
                        {c.id}
                      </span>
                    </td>
                    <td className={`text-center ${low(b[1])}`}>{ar(b[1])}</td>
                    <td className={`text-center ${low(b[2])}`}>{ar(b[2])}</td>
                    <td className={`text-center ${low(b[3])}`}>{ar(b[3])}</td>
                    <td className="text-center font-bold">
                      {ar(b[1] + b[2] + b[3])}
                    </td>
                    <td className="text-center opacity-70">
                      {b.inactive ? ar(b.inactive) : "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-sm opacity-70">
          الأحمر = أقل من ٢٠ سؤال، يعني بتبدأ تتكرر بسرعة. زيارات الموقع
          بالتفصيل في Vercel ← Analytics.
        </p>
      </section>
    </div>
  );
}

/* ———————— الملاحظات ———————— */

type FeedbackRow = {
  id: string;
  kind: "report" | "suggestion";
  message: string;
  question_text: string | null;
  question_id: string | null;
  category: string | null;
  suggested_answer: string | null;
  name: string | null;
  contact?: string | null;
  page: string | null;
  status: string;
  created_at: string;
};

function FeedbackTab({ onChange }: { onChange: () => void }) {
  const [filter, setFilter] = useState<"new" | "done" | "all">("new");
  const [rows, setRows] = useState<FeedbackRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    admin<{ rows: FeedbackRow[] }>("fb-list", { status: filter })
      .then((r) => setRows(r.rows))
      .catch((e: Error) => setError(e.message));
  }, [filter]);
  useEffect(load, [load]);

  const act = async (action: string, body: Record<string, unknown>) => {
    try {
      await admin(action, body);
      load();
      onChange();
    } catch (e) {
      void notifyError(e);
    }
  };

  const label = (r: FeedbackRow) =>
    r.kind === "report"
      ? "🚩 بلاغ"
      : r.page === "feedback"
        ? "💬 رأي"
        : "💡 اقتراح";

  return (
    <div className="anim-in flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["new", "الجديدة"],
            ["done", "اللي انقرت"],
            ["all", "الكل"],
          ] as const
        ).map(([id, l]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-full px-4 py-1.5 ${filter === id ? "bg-saffron ring-2 ring-coffee" : "bg-white"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {error && <p className="rounded-2xl bg-rose p-3">{error}</p>}
      {rows?.length === 0 && (
        <p className="rounded-2xl bg-white p-5 text-center">ما فيه شي هنا 🎉</p>
      )}
      {rows?.map((r) => (
        <article
          key={r.id}
          className={`flex flex-col gap-2 rounded-[22px] bg-white p-4 ${r.status === "done" ? "opacity-60" : ""}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
            <span className="font-bold">
              {label(r)}{" "}
              {r.category && (
                <span className="font-normal">– {r.category}</span>
              )}
            </span>
            <span className="opacity-70">
              {r.name ? `${r.name} – ` : ""}
              {dateAr(r.created_at, true)}
            </span>
          </div>
          {r.question_text && (
            <p className="rounded-xl bg-sand px-3 py-2">
              السؤال: {r.question_text}
            </p>
          )}
          {r.suggested_answer && <p>الجواب المقترح: {r.suggested_answer}</p>}
          <p className="whitespace-pre-line text-lg">{r.message}</p>
          {r.contact && (
            <p className="self-start rounded-xl bg-mint px-3 py-1.5">
              📞 يبينا نتواصل معه:{" "}
              {/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.contact) ? (
                <a
                  href={`mailto:${r.contact}`}
                  dir="ltr"
                  className="font-bold"
                >
                  {r.contact}
                </a>
              ) : (
                <b dir="auto">{r.contact}</b>
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {r.status === "new" ? (
              <button
                type="button"
                onClick={() => act("fb-status", { id: r.id, status: "done" })}
                className="rounded-full bg-mint px-4 py-1.5"
              >
                ✓ انقرت
              </button>
            ) : (
              <button
                type="button"
                onClick={() => act("fb-status", { id: r.id, status: "new" })}
                className="rounded-full bg-sand px-4 py-1.5"
              >
                رجّعها جديدة
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                const ok = await ask({ title: "تحذف الملاحظة؟", body: "الحذف نهائي وما يرجع.", yes: "احذفها", danger: true });
                if (ok) void act("fb-delete", { id: r.id });
              }}
              className="rounded-full bg-rose px-4 py-1.5"
            >
              🗑️ حذف
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

/* ———————— المستخدمين ———————— */

function UsersTab({ stats }: { stats: Stats }) {
  if (!stats.hosts)
    return (
      <p className="rounded-2xl bg-rose p-4">
        جدول المستخدمين مو موجود. {missing} في Supabase.
      </p>
    );
  return (
    <section className="anim-in flex flex-col gap-3 rounded-[24px] bg-white p-5">
      <h2 className="font-display text-2xl">
        أصحاب الشاشات ({ar(stats.hosts.total)})
      </h2>
      <p className="text-sm opacity-70">
        اللي سجّلوا دخول وفعّلوا حساباتهم عشان يفتحون الشاشة. اللاعبين بالجوالات
        ما يسجّلون، فعددهم يطلع في «الألعاب».
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-[15px]">
          <thead>
            <tr className="border-b-2 border-sand">
              <th className="py-2 text-start">الاسم</th>
              <th className="text-start">الإيميل</th>
              <th className="text-start">الجوال</th>
              <th className="text-center">أول دخول</th>
              <th className="text-center">آخر دخول</th>
              <th className="text-center">الزيارات</th>
              <th className="text-center">الألعاب</th>
            </tr>
          </thead>
          <tbody>
            {stats.hosts.list.map((h) => (
              <tr key={h.uid} className="border-b border-sand/60">
                <td className="flex items-center gap-2 py-2">
                  {h.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={h.photo}
                      alt=""
                      className="h-7 w-7 rounded-full"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span>👤</span>
                  )}
                  {h.name ?? "–"}
                </td>
                <td dir="ltr" className="text-start">
                  {h.email}
                </td>
                <td dir="ltr" className="text-start">
                  {h.phone ? prettyPhone(h.phone) : "–"}
                </td>
                <td className="text-center">{dateAr(h.first_seen)}</td>
                <td className="text-center">{dateAr(h.last_seen, true)}</td>
                <td className="text-center">{ar(h.visits)}</td>
                <td className="text-center font-bold">{ar(h.games)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
