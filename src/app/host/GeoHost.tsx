"use client";

import { confirmEnd } from "@/components/Dialogs";
import { gameNow } from "@/lib/clock";
import { useCallback, useEffect, useRef, useState } from "react";
import Dallool from "@/components/Dallool";
import RoundSplash from "@/components/RoundSplash";
import SaudiMap, { Pin, Star, type View, fullView } from "@/components/SaudiMap";
import { type GeoMap, type GeoPlace, type LatLng, type MapId, distanceKm, geoScore, kmText, loadGeoPlaces, mapOf, toXY } from "@/lib/geo";
import { type GameOptions, opt } from "@/lib/options";
import { type GeoState, type PlayerAction, type TeamId, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import HostShell from "./HostShell";
import type { HostContext } from "./HostApp";

const READY = 3;
const AUTO_NEXT = 15;
const COLORS = ["#d62839", "#3fa34d", "#2f6fd6", "#8e44ad", "#e67e22", "#16a085", "#c0398b", "#795548", "#34495e", "#b8860b"];

/** «صور من وين؟» → الخرائط */
const REGIONS: Record<number, MapId[]> = { 1: ["saudi"], 2: ["gulf"], 3: ["world"], 0: ["saudi", "gulf", "world"] };

/** نكبّر الخريطة على المكان الصح وتخمينات الكل */
function fitView(points: { x: number; y: number }[], M: GeoMap): View {
  const FULL_VIEW = fullView(M);
  if (!points.length) return FULL_VIEW;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  let x0 = Math.min(...xs);
  let x1 = Math.max(...xs);
  let y0 = Math.min(...ys);
  let y1 = Math.max(...ys);
  const pad = Math.max(M.W / 14, (x1 - x0) * 0.25, (y1 - y0) * 0.25);
  x0 -= pad;
  x1 += pad;
  y0 -= pad * 1.4;
  y1 += pad * 0.6;
  const aspect = FULL_VIEW.w / FULL_VIEW.h;
  let w = x1 - x0;
  let h = y1 - y0;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  w = Math.min(FULL_VIEW.w, Math.max(M.W / 5.4, w));
  h = w / aspect;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** وين الصورة؟ صورة على التلفزيون، وكل واحد يحط دبوس بجواله */
export default function GeoHost({
  ctx,
  code,
  options,
  preload,
}: {
  ctx: HostContext;
  code: string;
  options?: GameOptions;
  /** للتجربة: صور جاهزة بدل ما نجيبها من القاعدة */
  preload?: GeoPlace[];
}) {
  const { onAction, publish, finish, quit } = ctx;
  const [setup] = useState(() => ({
    count: opt("geo", options, "count"),
    pickSecs: opt("geo", options, "seconds"),
    modes: REGIONS[opt("geo", options, "region")] ?? REGIONS[1],
    labels: opt("geo", options, "labels") === 1,
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji })),
  }));
  const { count, pickSecs, modes, players, labels: LABELS } = setup;
  const [places, setPlaces] = useState<GeoPlace[] | null>(preload ?? null);
  const [loadError, setLoadError] = useState("");
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<GeoState["phase"]>("ready");
  const [secsLeft, setSecsLeft] = useState(READY);
  const [guesses, setGuesses] = useState<Record<string, LatLng>>({});
  const [scores, setScores] = useState<Record<string, number>>({});
  const [nextIn, setNextIn] = useState(AUTO_NEXT);
  const guessesRef = useRef<Record<string, LatLng>>({});
  const place = places?.[index] ?? null;
  const M = mapOf(place?.mode);
  const total = places?.length ?? count;
  const rid = `${code}-g${index}`;
  const colorOf = (id: string) => COLORS[Math.max(0, players.findIndex((p) => p.id === id)) % COLORS.length];

  useEffect(() => {
    if (preload) return;
    let alive = true;
    loadGeoPlaces(count, modes)
      .then((p) => {
        if (!alive) return;
        if (!p.length) setLoadError("ما فيه صور لهالمنطقة للحين 😅");
        else setPlaces(p);
      })
      .catch(() => alive && setLoadError("ما قدرنا نجيب الصور. تأكد من النت وجرّب ثاني."));
    return () => {
      alive = false;
    };
  }, [count, modes, preload]);

  // نحمّل الصورة الجاية بدري عشان تطلع على طول
  useEffect(() => {
    const nxt = places?.[index + 1];
    if (nxt) new Image().src = nxt.image_url;
  }, [places, index]);

  const presentIds = players.filter((p) => ctx.players.some((x) => x.id === p.id)).map((p) => p.id);
  const presentRef = useRef(presentIds);
  useEffect(() => {
    presentRef.current = presentIds;
  });

  const km: Record<string, number> = {};
  const points: Record<string, number> = {};
  if (place) {
    for (const p of players) {
      const g = guesses[p.id];
      if (!g) continue;
      km[p.id] = Math.round(distanceKm(place, g) * 10) / 10;
      points[p.id] = geoScore(km[p.id], M);
    }
  }

  const awarded = useRef(-1);
  const indexRef = useRef(0);
  useEffect(() => {
    indexRef.current = index;
  });
  const reveal = useCallback(() => {
    const i = indexRef.current;
    const pl = places?.[i];
    if (!pl || awarded.current === i) return;
    awarded.current = i;
    const g = guessesRef.current;
    setScores((old) => {
      const nxt = { ...old };
      for (const p of players) {
        if (!g[p.id]) continue;
        nxt[p.id] = Math.round(((nxt[p.id] ?? 0) + geoScore(distanceKm(pl, g[p.id]), mapOf(pl.mode))) * 10) / 10;
      }
      return nxt;
    });
    sfx.correct();
    setNextIn(AUTO_NEXT);
    setPhase("reveal");
  }, [places, players]);

  useEffect(() => {
    if (!places || (phase !== "ready" && phase !== "pick")) return;
    const secs = phase === "ready" ? READY : pickSecs;
    const endsAt = gameNow() + secs * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setSecsLeft(left);
      if (left > 0) return;
      clearInterval(t);
      if (phase === "ready") {
        setSecsLeft(pickSecs);
        setPhase("pick");
      } else reveal();
    }, 200);
    return () => clearInterval(t);
  }, [places, phase, index, pickSecs, reveal]);

  const next = useCallback(() => {
    if (index + 1 >= total) {
      setPhase("over");
      return;
    }
    guessesRef.current = {};
    setGuesses({});
    setSecsLeft(READY);
    setIndex((i) => i + 1);
    setPhase("ready");
  }, [index, total]);

  useEffect(() => {
    if (phase !== "reveal") return;
    const endsAt = gameNow() + AUTO_NEXT * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - gameNow()) / 1000));
      setNextIn(left);
      if (left === 0) {
        clearInterval(t);
        next();
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase, next]);

  useEffect(() => {
    onAction((a: PlayerAction) => {
      if (a.type !== "geo-pick" || a.rid !== rid || phase !== "pick") return;
      if (!players.some((p) => p.id === a.from) || guessesRef.current[a.from]) return;
      const lat = Number(a.lat);
      const lng = Number(a.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
      const ng = { ...guessesRef.current, [a.from]: { lat, lng } };
      guessesRef.current = ng;
      setGuesses(ng);
      sfx.pop();
      if (presentRef.current.every((id) => ng[id])) reveal();
    });
    return () => onAction(null);
  }, [onAction, rid, phase, players, reveal]);

  useEffect(() => {
    if (!places) return;
    const shown = phase === "reveal";
    publish({
      kind: "geo",
      phase,
      rid,
      index,
      total,
      secsLeft,
      players,
      submittedIds: Object.keys(guesses),
      credit: place?.credit ?? null,
      map: M.id,
      labels: LABELS,
      answer: shown && place ? { lat: place.lat, lng: place.lng, place: place.place } : null,
      guesses: shown ? guesses : null,
      km: shown ? km : null,
      points: shown ? points : null,
      scores,
    });
    // km و points مشتقة من guesses
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, places, phase, rid, index, total, secsLeft, guesses, scores]);

  const finishGame = () => {
    const ranked = players.map((p) => ({ ...p, score: scores[p.id] ?? 0 })).sort((a, b) => b.score - a.score);
    const best = ranked[0];
    const teamScores: Record<TeamId, number> = { a: 0, b: 0 };
    finish({
      kind: "geo",
      headline: best && best.score ? `👑 ${best.emoji} ${best.name} أشطر واحد بالخريطة (${ar(best.score)} من ${ar(total * 10)})` : undefined,
      teamScores,
      players: ranked.map((p) => ({ ...p, team: ctx.players.find((x) => x.id === p.id)?.team ?? "a" })),
      solo: true,
    });
  };

  const right = (
    <span className="flex items-center gap-2">
      <span className="rounded-full bg-white px-4 py-2 text-[17px] font-medium">
        صورة {ar(Math.min(index + 1, total))} من {ar(total)}
      </span>
      <button type="button" onClick={() => confirmEnd(finishGame)()} className="rounded-full bg-white px-4 py-2 text-[15px] font-medium transition hover:bg-sand">
        إنهاء
      </button>
    </span>
  );

  if (loadError) {
    return (
      <HostShell title="📍 وين الصورة؟" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Dallool mood="sad" className="h-[180px] w-[150px]" />
          <h1 className="font-display text-4xl">{loadError}</h1>
          <button type="button" onClick={quit} className="rounded-full bg-white px-6 py-3 font-medium">
            رجوع
          </button>
        </div>
      </HostShell>
    );
  }

  if (!places || !place) {
    return (
      <HostShell title="📍 وين الصورة؟" code={code}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <Dallool mood="think" className="h-[180px] w-[150px]" />
          <p className="font-display text-3xl">دلّول يجيب الصور…</p>
        </div>
      </HostShell>
    );
  }

  const target = toXY(place, M);
  const guessXY = players.filter((p) => guesses[p.id]).map((p) => ({ ...p, ...toXY(guesses[p.id], M) }));
  const ranked = [...players].sort((a, b) => (points[b.id] ?? -1) - (points[a.id] ?? -1));
  const bestPts = Math.max(0, ...Object.values(points));
  const totals = [...players].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));

  return (
    <HostShell title="📍 وين الصورة؟" code={code} right={right} wide>
      {phase === "ready" && (
        <>
          <RoundSplash key={`r${index}`} text={`صورة ${ar(index + 1)}`} />
          <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5 text-center">
            <Dallool mood="wow" className="h-[200px] w-[170px]" />
            <h1 className="font-display text-[clamp(40px,5.5vw,72px)] leading-tight">جهّزوا الخرايط 🗺️</h1>
            <span className="font-display text-7xl">{ar(secsLeft)}</span>
          </div>
        </>
      )}

      {phase === "pick" && (
        <div className="anim-in flex min-h-0 flex-1 flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-[clamp(28px,3.4vw,46px)] leading-tight">وين هالمكان؟ حطّوا الدبوس بجوالاتكم 📍</h1>
            <span className={`shrink-0 rounded-full px-5 py-2 font-display text-3xl ${secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
              ⏱️ {ar(secsLeft)}
            </span>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={place.image_url}
              alt="وين هالمكان؟"
              className="pop-in max-h-[64vh] w-auto max-w-full rounded-[28px] border-[6px] border-white object-contain shadow-[0_8px_0_rgba(59,36,24,0.15)]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {players.map((p) => (
              <span key={p.id} className={`rounded-2xl px-4 py-1.5 text-lg ${guesses[p.id] ? "bg-mint" : "bg-white opacity-60"}`}>
                {p.emoji} {p.name} {guesses[p.id] ? "📍" : "⏳"}
              </span>
            ))}
            <button type="button" onClick={reveal} className="rounded-full bg-white px-5 py-2 font-medium">
              اكشف الحين
            </button>
          </div>
          {place.credit && <p className="text-center text-[13px] opacity-60">📷 {place.credit}</p>}
        </div>
      )}

      {phase === "reveal" && (
        <div className="anim-in grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
          <div className="relative min-h-[50vh] overflow-hidden rounded-[28px] border-[6px] border-white bg-[#bfe3f2]">
            <SaudiMap map={M} view={fitView([target, ...guessXY], M)} pxWidth={900} className="absolute inset-0 h-full w-full">
              {(k) => (
                <>
                  {guessXY.map((g) => (
                    <line
                      key={`l${g.id}`}
                      x1={g.x}
                      y1={g.y}
                      x2={target.x}
                      y2={target.y}
                      stroke={colorOf(g.id)}
                      strokeWidth={3 * k}
                      strokeDasharray={`${8 * k} ${6 * k}`}
                    />
                  ))}
                  {guessXY.map((g) => (
                    <Pin key={g.id} x={g.x} y={g.y} k={k * 1.2} color={colorOf(g.id)} label={g.emoji} />
                  ))}
                  <Star x={target.x} y={target.y} k={k * 1.4} />
                </>
              )}
            </SaudiMap>
          </div>
          <div className="flex min-h-0 flex-col gap-3">
            <div className="flex items-center gap-3 rounded-[24px] bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={place.image_url} alt={place.place} className="h-24 w-32 shrink-0 rounded-[14px] object-cover" />
              <div className="flex min-w-0 flex-col">
                <span className="text-[15px] opacity-70">⭐ المكان الصح</span>
                <span className="font-display text-3xl leading-tight">{place.place}</span>
              </div>
            </div>
            <div className="flex min-h-0 flex-col gap-2 overflow-auto">
              {ranked.map((p) => {
                const has = km[p.id] !== undefined;
                const top = has && points[p.id] === bestPts && bestPts > 0;
                return (
                  <div key={p.id} className={`flex items-center justify-between gap-3 rounded-[18px] bg-white px-4 py-2.5 ${top ? "ring-4 ring-saffron" : ""}`}>
                    <span className="flex items-center gap-2 text-xl font-medium">
                      <span className="inline-block h-4 w-4 rounded-full" style={{ background: colorOf(p.id) }} />
                      {top ? "👑 " : ""}
                      {p.emoji} {p.name}
                    </span>
                    <span className="flex items-baseline gap-3">
                      <span className="text-[15px] opacity-70">{has ? kmText(km[p.id]) : "ما حط دبوس 😴"}</span>
                      <span className="font-display text-2xl">{ar(points[p.id] ?? 0)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-auto flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={next}
                className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-2xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
              >
                {index + 1 >= total ? "النتيجة 🏆" : "الصورة الجاية ←"}
              </button>
              <span className="text-[14px] opacity-70">يكمل لحاله بعد {ar(nextIn)}</span>
              {place.credit && <span className="text-[12px] opacity-60">📷 {place.credit}</span>}
            </div>
          </div>
        </div>
      )}

      {phase === "over" && (
        <div className="anim-in flex flex-1 flex-col items-center justify-center gap-5">
          <Dallool mood="wow" className="h-[170px] w-[144px]" />
          <h1 className="font-display text-5xl">مين أشطر واحد بالخريطة؟ 🏆</h1>
          <div className="flex w-full max-w-[640px] flex-col gap-2">
            {totals.map((p, i) => (
              <div key={p.id} className={`flex items-center justify-between rounded-[20px] px-5 py-3 text-2xl ${i === 0 ? "bg-saffron" : "bg-white"}`}>
                <span className="font-medium">
                  {["🥇", "🥈", "🥉"][i] ?? ""} {p.emoji} {p.name}
                </span>
                <span className="font-display text-3xl">
                  {ar(scores[p.id] ?? 0)} <span className="text-xl opacity-60">من {ar(total * 10)}</span>
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={finishGame}
            className="rounded-[18px] bg-shemagh px-8 py-3 font-display text-3xl text-white shadow-[0_5px_0_var(--color-shemagh-dark)]"
          >
            النتيجة 🏆
          </button>
        </div>
      )}
    </HostShell>
  );
}
