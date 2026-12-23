"use client";

import { useEffect, useRef, useState } from "react";
import SaudiMap, { Pin, Star, fullView, snapToCity, useMapGestures, type View } from "@/components/SaudiMap";
import { type GeoMap, type LatLng, kmText, mapOf, toLatLng, toXY } from "@/lib/geo";
import { type GeoState, type PlayerAction, ar } from "@/lib/room";
import { sfx } from "@/lib/sound";
import { Center } from "./PlayerViews";

type Send = (a: PlayerAction) => void;

/** خريطة الجوال: حرّك بإصبع، كبّر بإصبعين، والمسة تحط الدبوس */
function PinMap({
  map,
  onPick,
  labels,
  secsLeft,
}: {
  map: GeoMap;
  onPick: (p: LatLng) => void;
  labels: boolean;
  secsLeft: number;
}) {
  const [pin, setPin] = useState<{ x: number; y: number } | null>(null);
  const [px, setPx] = useState(360);
  const at = useRef<{ view: View | null; px: number }>({ view: null, px: 360 });
  const { view, svg, handlers, zoomButton } = useMapGestures((x, y) => {
    const v = at.current.view;
    setPin(v ? snapToCity(x, y, map, v, v.w / Math.max(200, at.current.px), labels) : { x, y });
    sfx.pop();
  }, map);
  useEffect(() => {
    at.current = { view, px };
  }, [view, px]);

  // حطّ دبوس وما ثبّت: آخر ثانيتين ينرسل لحاله بدل ما ياخذ صفر
  const sent = useRef(false);
  useEffect(() => {
    if (pin && !sent.current && secsLeft > 0 && secsLeft <= 2) {
      sent.current = true;
      onPick(toLatLng(pin.x, pin.y, map));
    }
  }, [pin, secsLeft, onPick, map]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div
        className="relative min-h-[300px] flex-1 overflow-hidden rounded-[22px] border-4 border-white bg-[#bfe3f2]"
        ref={(el) => {
          if (el && Math.abs(el.clientWidth - px) > 4) setPx(el.clientWidth);
        }}
      >
        <SaudiMap map={map} view={view} pxWidth={px} svgRef={svg} labels={labels} className="absolute inset-0 h-full w-full touch-none select-none" {...handlers}>
          {(k) => pin && <Pin x={pin.x} y={pin.y} k={k * 1.3} />}
        </SaudiMap>
        <div className="absolute bottom-2 left-2 flex flex-col gap-2">
          <button type="button" aria-label="كبّر" onClick={() => zoomButton(1.6)} className="h-11 w-11 rounded-full bg-white text-2xl shadow">
            +
          </button>
          <button type="button" aria-label="صغّر" onClick={() => zoomButton(1 / 1.6)} className="h-11 w-11 rounded-full bg-white text-2xl shadow">
            −
          </button>
        </div>
        {!pin && (
          <span className="pointer-events-none absolute inset-x-0 top-2 mx-auto w-fit rounded-full bg-white/90 px-3 py-1 text-[14px]">
            المس الخريطة عشان تحط الدبوس 📍
          </span>
        )}
      </div>
      <button
        type="button"
        disabled={!pin}
        onClick={() => {
          if (!pin || sent.current) return;
          sent.current = true;
          onPick(toLatLng(pin.x, pin.y, map));
        }}
        className="h-16 shrink-0 rounded-[20px] bg-cardamom font-display text-3xl text-white shadow-[0_5px_0_#2c7a37] transition active:translate-y-1 active:shadow-none disabled:opacity-40"
      >
        ثبّت 📍
      </button>
    </div>
  );
}

export function GeoPlayer({ game, myId, send }: { game: GeoState; myId: string; send: Send }) {
  const [picked, setPicked] = useState<{ rid: string; p: LatLng } | null>(null);
  const mine = picked?.rid === game.rid ? picked.p : null;
  const myScore = game.scores[myId] ?? 0;
  const M = mapOf(game.map);

  if (!game.players.some((p) => p.id === myId)) {
    return <Center mood="think" title="اللعبة بدأت 📍" body="تابع من التلفزيون، وتلعب الجاية." />;
  }
  if (game.phase === "over") {
    return <Center mood="wow" title={`نقاطك: ${ar(myScore)}`} body={`من ${ar(game.total * 10)} – الترتيب على التلفزيون 📺`} />;
  }
  if (game.phase === "ready") {
    return <Center mood="wow" title="عيونك على التلفزيون 👀" body="صورة جاية، وأنت تحدد مكانها على الخريطة." />;
  }

  if (game.phase === "reveal") {
    const g = game.guesses?.[myId] ?? mine;
    const km = game.km?.[myId];
    const pts = game.points?.[myId] ?? 0;
    const a = game.answer;
    return (
      <div className="anim-in flex flex-1 flex-col gap-3 text-center">
        {a && (
          <div className="relative h-[260px] overflow-hidden rounded-[22px] border-4 border-white">
            <SaudiMap map={M} view={fullView(M)} pxWidth={340} className="absolute inset-0 h-full w-full">
              {(k) => {
                const t = toXY(a, M);
                const m = g ? toXY(g, M) : null;
                return (
                  <>
                    {m && <line x1={m.x} y1={m.y} x2={t.x} y2={t.y} stroke="#d62839" strokeWidth={3 * k} strokeDasharray={`${8 * k} ${6 * k}`} />}
                    {m && <Pin x={m.x} y={m.y} k={k * 1.2} />}
                    <Star x={t.x} y={t.y} k={k * 1.3} />
                  </>
                );
              }}
            </SaudiMap>
          </div>
        )}
        <p className="font-display text-2xl">⭐ {a?.place}</p>
        <p className="font-display text-5xl">{ar(pts)} من ١٠</p>
        <p className="text-xl">{km !== undefined ? `بعدت ${kmText(km)}` : "ما لحقت تحط دبوس 😅"}</p>
        <p className="opacity-70">مجموعك: {ar(myScore)}</p>
      </div>
    );
  }

  const done = mine !== null || game.submittedIds.includes(myId);
  return (
    <div className="anim-in flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between text-[15px]">
        <span>
          صورة {ar(game.index + 1)} من {ar(game.total)}
        </span>
        <span className={`rounded-full px-3 py-1 font-display text-xl ${game.secsLeft <= 10 ? "bg-shemagh text-white" : "bg-white"}`}>
          ⏱️ {ar(game.secsLeft)}
        </span>
      </div>
      {done ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <p className="font-display text-4xl">ثبّتت 📍</p>
          <p>
            حطّوا {ar(game.submittedIds.length)} من {ar(game.players.length)}، ننتظر الباقين…
          </p>
        </div>
      ) : (
        <>
          <p className="text-center font-display text-2xl">وين صورة التلفزيون؟ 🗺️</p>
          <PinMap
            key={game.rid}
            map={M}
            labels={game.labels ?? false}
            secsLeft={game.secsLeft}
            onPick={(p) => {
              setPicked({ rid: game.rid, p });
              send({ type: "geo-pick", from: myId, rid: game.rid, lat: p.lat, lng: p.lng });
            }}
          />
        </>
      )}
    </div>
  );
}
