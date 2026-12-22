"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import type { Banner } from "@/lib/game-meta";

const KEY = "qaada-banner-closed";
const TONES: Record<Banner["tone"], string> = {
  info: "bg-coffee text-paper",
  party: "bg-saffron text-coffee",
  warn: "bg-shemagh text-white",
};

// الإعلانات اللي سكّرها هذا الجهاز (بمعرّف الإعلان، فلو كتبت إعلان جديد يرجع يطلع)
const listeners = new Set<() => void>();
const closedId = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/**
 * شريط الإعلان أعلى الموقع: نصه من لوحة الإدارة.
 * ما يطلع وقت اللعب (جوال اللاعب أو شاشة الغرفة) عشان ما يخرّب الشاشة
 */
export default function SiteBanner({ banner, inGame = false }: { banner: Banner | null; inGame?: boolean }) {
  const path = usePathname();
  const closed = useSyncExternalStore(subscribe, closedId, () => "");
  if (!banner || closed === banner.id) return null;
  if (!inGame && (path.startsWith("/join") || path.startsWith("/host") || path.startsWith("/admin"))) return null;
  const close = () => {
    try {
      localStorage.setItem(KEY, banner.id);
    } catch {}
    listeners.forEach((l) => l());
  };
  return (
    <div role="status" className={`flex items-center gap-3 px-4 py-2.5 text-center text-[15px] md:text-[17px] ${TONES[banner.tone] ?? TONES.info} ${inGame ? "rounded-[20px]" : ""}`}>
      <span className="flex-1 font-medium leading-relaxed">
        {banner.text}
        {banner.link && (
          <>
            {" "}
            <a href={banner.link} className="font-bold underline underline-offset-4">
              شوف ←
            </a>
          </>
        )}
      </span>
      <button type="button" onClick={close} aria-label="سكّر الإعلان" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/20 text-lg">
        ✕
      </button>
    </div>
  );
}
