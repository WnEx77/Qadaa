"use client";

import { useEffect, useState } from "react";

type Place = { uri: string; author: string; authorUri: string | null };

const cls = "pop-in w-auto max-w-full rounded-[22px] border-4 border-white object-contain shadow-[0_8px_0_rgba(59,36,24,0.15)]";

/** صورة السؤال (لو له صورة). تاخذ المساحة المتاحة بدون ما تقص شي من الصورة.
 *  «gplace:…» = صورة مكان من قوقل: تنجاب وقت العرض، ومعها اسم صاحبها و«Google Maps» حسب شروطهم */
export default function QuestionImage({ src, className = "" }: { src?: string | null; className?: string }) {
  if (!src) return null;
  if (src.startsWith("gplace:")) return <PlaceImage key={src} src={src} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="صورة السؤال" className={`${cls} ${className}`} />
  );
}

function PlaceImage({ src, className }: { src: string; className: string }) {
  const [place, setPlace] = useState<Place | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch(`/api/place-photo?src=${encodeURIComponent(src)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Place>) : Promise.reject(new Error(String(r.status)))))
      .then((p) => alive && setPlace(p))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [src]);
  if (failed) return <p className="rounded-2xl bg-sand px-4 py-3 text-sm">الصورة ما حمّلت 😕</p>;
  if (!place) return <div className={`aspect-[4/3] max-h-[36vh] animate-pulse rounded-[22px] bg-sand ${className}`} />;
  return (
    <figure className="flex min-h-0 flex-col items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={place.uri} alt="صورة المكان" referrerPolicy="no-referrer" className={`${cls} ${className}`} />
      <figcaption className="mt-1 text-xs text-ink/60" dir="auto">
        📷{" "}
        {place.authorUri ? (
          <a href={place.authorUri} target="_blank" rel="noopener noreferrer" className="underline">
            {place.author}
          </a>
        ) : (
          place.author
        )}{" "}
        · Google Maps
      </figcaption>
    </figure>
  );
}
