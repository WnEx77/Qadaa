"use client";

import { useEffect, useSyncExternalStore } from "react";

/** الوضع الداكن («وضع السهرة») لشاشة التلفزيون والجوالات. ينحفظ في الجهاز */
const KEY = "qaada-dark";
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v !== null) return v === "1";
  } catch {}
  // أول مرة: نمشي على إعداد الجهاز
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function setDark(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {}
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** هل الوضع الداكن شغال؟ (للأزرار) */
export function useDarkMode(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

/** يطبّق الوضع الداكن على الصفحة طول ما الشاشة مفتوحة (شاشة المضيف وصفحة الجوال) */
export function useApplyDarkMode() {
  const dark = useDarkMode();
  useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle("night", dark);
    return () => el.classList.remove("night");
  }, [dark]);
}
