"use client";

import { useCallback, useEffect, useState } from "react";
import { notifyError } from "@/components/Dialogs";
import { GAME_TITLES, ar } from "@/lib/room";
import { admin, dateAr } from "./AdminApp";

type Room = { code: string; host: string; status: string; kind: string | null; players: number; started_at: string; updated_at: string; session: number | null };
type GameRow = {
  kind: string;
  total: number;
  week: number;
  avgPlayers: number;
  done: number;
  quit: number;
  closed: number;
  running: number;
  old: number;
  avgMinutes: number | null;
  last: string;
};

const STATUS: Record<string, string> = {
  lobby: "🚪 ينتظرون اللاعبين",
  picking: "🤔 يختارون لعبة",
  teams: "👥 يقسمون الفرق",
  playing: "🎮 يلعبون",
  results: "🏆 على النتيجة",
  night: "🌙 على ترتيب السهرة",
};

const title = (kind: string) => GAME_TITLES[kind as keyof typeof GAME_TITLES] ?? kind;
/** «قبل ٥ دقايق» */
function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60e3));
  if (m < 1) return "الحين";
  if (m < 60) return `قبل ${ar(m)} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return `قبل ${ar(h)} ساعة`;
  return `قبل ${ar(Math.round(h / 24))} يوم`;
}
const pct = (n: number, of: number) => (of ? `${ar(Math.round((n / of) * 100))}٪` : "–");

/** الغرف المفتوحة الحين، وتتحدث كل ٢٠ ثانية */
function LiveRooms({ onOpen }: { onOpen: (id: number) => void }) {
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [at, setAt] = useState("");
  const load = useCallback(() => {
    admin<{ rooms: Room[] }>("live-rooms")
      .then((r) => {
        setRooms(r.rooms);
        setAt(new Date().toLocaleTimeString("ar-SA", { hour: "numeric", minute: "2-digit" }));
      })
      .catch((e) => notifyError(e, "ما قدرنا نجيب الغرف"));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [load]);
  const playing = rooms?.filter((r) => r.status === "playing") ?? [];
  const people = rooms?.reduce((n, r) => n + r.players, 0) ?? 0;
  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl">🟢 الغرف المفتوحة الحين</h2>
        <span className="flex items-center gap-2 text-[15px] opacity-80">
          {at && `آخر تحديث ${at}`}
          <button type="button" onClick={load} className="rounded-full bg-sand px-3 py-1.5 font-medium opacity-100">
            🔄 حدّث
          </button>
        </span>
      </div>
      {!rooms ? (
        <p>نجيب الغرف…</p>
      ) : !rooms.length ? (
        <p className="text-lg">ما فيه ولا غرفة مفتوحة الحين 😴</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            <Big n={rooms.length} label="غرفة مفتوحة" />
            <Big n={playing.length} label="يلعبون الحين" />
            <Big n={people} label="لاعب بالغرف" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-start">
              <thead>
                <tr className="text-[15px] opacity-70">
                  <th className="p-2 text-start">الغرفة</th>
                  <th className="p-2 text-start">صاحب الشاشة</th>
                  <th className="p-2 text-start">وش يسوون</th>
                  <th className="p-2 text-start">اللعبة</th>
                  <th className="p-2 text-start">اللاعبين</th>
                  <th className="p-2 text-start">مفتوحة من</th>
                  <th className="p-2 text-start"></th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.code} className="border-t border-coffee/10">
                    <td className="p-2 font-display text-xl" dir="ltr">
                      {r.code}
                    </td>
                    <td className="p-2">{r.host || "—"}</td>
                    <td className="p-2">{STATUS[r.status] ?? r.status}</td>
                    <td className="p-2">{r.kind ? title(r.kind) : "—"}</td>
                    <td className="p-2">{ar(r.players)}</td>
                    <td className="p-2 text-[15px]">{ago(r.started_at)}</td>
                    <td className="p-2">
                      {r.session && (
                        <button type="button" onClick={() => onOpen(r.session!)} className="rounded-full bg-coffee px-3 py-1 text-[14px] text-paper">
                          👀 تابعها
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="text-[14px] opacity-70">الشاشة تبلّغ عن نفسها كل دقيقة. اللي ما بلّغت من ٣ دقايق ما تطلع هنا.</p>
    </section>
  );
}

function Big({ n, label }: { n: number; label: string }) {
  return (
    <div className="flex min-w-[130px] flex-col rounded-[18px] bg-paper px-4 py-3">
      <span className="font-display text-4xl">{ar(n)}</span>
      <span className="text-[15px]">{label}</span>
    </div>
  );
}

/** كل لعبة بالأرقام */
function GameStats() {
  const [data, setData] = useState<{ games: GameRow[]; trackingSince: string | null } | null>(null);
  const [sort, setSort] = useState<"week" | "total" | "finish">("week");
  useEffect(() => {
    admin<{ games: GameRow[]; trackingSince: string | null }>("game-stats")
      .then(setData)
      .catch((e) => notifyError(e, "ما قدرنا نجيب الأرقام"));
  }, []);
  if (!data) return <section className="rounded-[24px] bg-white p-5">نجمع الأرقام…</section>;
  const ended = (g: GameRow) => g.done + g.quit + g.closed;
  const rows = [...data.games].sort((a, b) =>
    sort === "finish" ? b.done / Math.max(1, ended(b)) - a.done / Math.max(1, ended(a)) : sort === "total" ? b.total - a.total : b.week - a.week || b.total - a.total,
  );
  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-3xl">🎮 كل لعبة بالأرقام</h2>
        <label className="flex items-center gap-2">
          رتّب حسب
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-xl border-2 border-coffee/20 px-3 py-1.5">
            <option value="week">هالأسبوع</option>
            <option value="total">الكل</option>
            <option value="finish">نسبة الإكمال</option>
          </select>
        </label>
      </div>
      {!rows.length ? (
        <p>ما انلعبت ولا لعبة للحين.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="text-[15px] opacity-70">
                <th className="p-2 text-start">اللعبة</th>
                <th className="p-2 text-start">هالأسبوع</th>
                <th className="p-2 text-start">الكل</th>
                <th className="p-2 text-start">متوسط اللاعبين</th>
                <th className="p-2 text-start">كمّلوها للنتيجة</th>
                <th className="p-2 text-start">طلعوا بالنص</th>
                <th className="p-2 text-start">سكّروا الصفحة</th>
                <th className="p-2 text-start">متوسط المدة</th>
                <th className="p-2 text-start">آخر مرة</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g) => {
                const e = ended(g);
                return (
                  <tr key={g.kind} className="border-t border-coffee/10">
                    <td className="p-2 font-medium">{title(g.kind)}</td>
                    <td className="p-2 font-display text-xl">{ar(g.week)}</td>
                    <td className="p-2">{ar(g.total)}</td>
                    <td className="p-2">{ar(g.avgPlayers)}</td>
                    <td className="p-2">
                      <Bar value={g.done} of={e} color="bg-cardamom" />
                    </td>
                    <td className="p-2">
                      <Bar value={g.quit} of={e} color="bg-saffron" />
                    </td>
                    <td className="p-2">
                      <Bar value={g.closed} of={e} color="bg-shemagh" />
                    </td>
                    <td className="p-2">{g.avgMinutes != null ? `${ar(g.avgMinutes)} د` : "–"}</td>
                    <td className="p-2 text-[15px]">{g.last ? ago(g.last) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ul className="list-disc ps-5 text-[14px] leading-relaxed opacity-80">
        <li>«كمّلوها للنتيجة»: وصلوا صفحة النتيجة. «طلعوا بالنص»: ضغطوا إنهاء أو رجعوا لاختيار لعبة. «سكّروا الصفحة»: مر عليها ٣ ساعات بدون نهاية.</li>
        <li>
          النسب تنحسب من الألعاب اللي نعرف كيف خلصت.
          {data.trackingSince && ` بدأنا نتتبّع النهاية ${dateAr(data.trackingSince)}، والألعاب الأقدم ما تدخل في النسب.`}
        </li>
      </ul>
    </section>
  );
}

function Bar({ value, of, color }: { value: number; of: number; color: string }) {
  return (
    <span className="flex min-w-[110px] items-center gap-2">
      <span className="h-2.5 w-16 overflow-hidden rounded-full bg-sand">
        <span className={`block h-full ${color}`} style={{ width: of ? `${(value / of) * 100}%` : 0 }} />
      </span>
      <span className="text-[15px]">
        {ar(value)} <span className="opacity-60">({pct(value, of)})</span>
      </span>
    </span>
  );
}

export default function PlayTab({ onOpen }: { onOpen: (id: number) => void }) {
  return (
    <div className="anim-in flex flex-col gap-6">
      <LiveRooms onOpen={onOpen} />
      <GameStats />
    </div>
  );
}
