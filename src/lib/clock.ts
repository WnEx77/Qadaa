import { useSyncExternalStore } from "react";

/**
 * ساعة اللعبة: مثل Date.now() بس توقف لما توقف اللعبة.
 * كل مؤقتات الألعاب تحسب منها، فالإيقاف المؤقت يجمّدها كلها مع بعض.
 */
let pausedAt: number | null = null;
let offset = 0;
const listeners = new Set<() => void>();

export function gameNow(): number {
  return (pausedAt ?? Date.now()) - offset;
}

export function isPaused(): boolean {
  return pausedAt !== null;
}

export function setPaused(p: boolean) {
  if (p === isPaused()) return;
  if (p) pausedAt = Date.now();
  else {
    offset += Date.now() - (pausedAt ?? Date.now());
    pausedAt = null;
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** للمؤقتات اللي تشتغل بـ setTimeout: توقف وترجع تبدأ مع الإيقاف */
export function usePaused(): boolean {
  return useSyncExternalStore(subscribe, isPaused, () => false);
}
