"use client";

import { useEffect } from "react";

/** ألوان قعدة للكونفيتي */
const COLORS = ["#d62839", "#ffc93c", "#3fa34d", "#fff6e9", "#ffd9dd"];

/**
 * كونفيتي لحظة الفوز. يحترم «تقليل الحركة» في الجهاز.
 * big = دفعة أكبر من الجانبين (للبطل الأول)
 */
export function confetti(big = false) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  void import("canvas-confetti").then(({ default: fire }) => {
    const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 60 };
    fire({ ...base, particleCount: big ? 140 : 80, spread: 80, startVelocity: 45, origin: { y: 0.6 } });
    if (!big) return;
    setTimeout(() => {
      fire({ ...base, particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } });
      fire({ ...base, particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } });
    }, 350);
  });
}

/** يطلق كونفيتي مرة وحدة لما يظهر */
export default function Celebrate({ when = true, big = false }: { when?: boolean; big?: boolean }) {
  useEffect(() => {
    if (when) confetti(big);
  }, [when, big]);
  return null;
}
