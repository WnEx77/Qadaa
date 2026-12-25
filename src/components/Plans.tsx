"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { notifyError } from "@/components/Dialogs";
import { authedPost, useUser } from "@/lib/firebase";

export type Plan = { id: string; name: string; hours: number; price: number };
export type PassInfo = { plan: string; ends_at: string } | null;

const ar = (n: number) => n.toLocaleString("ar-SA");

export function priceText(halalas: number) {
  const r = halalas / 100;
  return `${ar(Number.isInteger(r) ? r : Math.round(r * 100) / 100)} ريال`;
}

export function lengthText(hours: number) {
  if (hours < 48) return `${ar(hours)} ساعة`;
  const days = Math.round(hours / 24);
  return days <= 10 ? `${ar(days)} أيام` : `${ar(days)} يوم`;
}

export function untilText(iso: string) {
  return new Date(iso).toLocaleString("ar-SA", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
}

const LOOK: Record<string, { emoji: string; bg: string; note: string }> = {
  night: { emoji: "🌙", bg: "bg-saffron", note: "لسهرة الليلة" },
  week: { emoji: "📅", bg: "bg-mint", note: "للأسبوع كامل" },
  month: { emoji: "👑", bg: "bg-rose", note: "الأوفر" },
};

/** الباقات وأسعارها من السيرفر (الأسعار تتعدّل من لوحة الإدارة) */
export function usePlans() {
  const [state, setState] = useState<{ on: boolean; plans: Plan[] } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/pay")
      .then((r) => r.json())
      .then((d) => alive && setState({ on: Boolean(d.on), plans: d.plans ?? [] }))
      .catch(() => alive && setState({ on: false, plans: [] }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

export async function buy(plan: string) {
  try {
    const r = await authedPost<{ url: string }>("/api/pay", { action: "buy", plan });
    window.location.href = r.url;
  } catch (e) {
    notifyError(e, "ما قدرنا نفتح الدفع 😕");
  }
}

/** بطاقات الباقات مع زر الشراء */
export function PlanCards({ plans }: { plans: Plan[] }) {
  const user = useUser();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {plans.map((p) => {
        const look = LOOK[p.id] ?? { emoji: "🎟️", bg: "bg-sand", note: "" };
        return (
          <div key={p.id} className={`flex flex-col items-center gap-2 rounded-[28px] ${look.bg} p-5 text-center text-coffee`}>
            <span className="text-5xl" aria-hidden>
              {look.emoji}
            </span>
            <h3 className="font-display text-3xl">{p.name}</h3>
            <p className="text-lg">كل الألعاب لمدة {lengthText(p.hours)}</p>
            {look.note && <p className="text-sm opacity-80">{look.note}</p>}
            <p className="font-display text-4xl">{priceText(p.price)}</p>
            {user ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy(p.id);
                  await buy(p.id);
                  setBusy(null);
                }}
                className="mt-1 w-full rounded-2xl bg-coffee px-5 py-3 text-lg font-bold text-paper transition hover:bg-shemagh disabled:opacity-60"
              >
                {busy === p.id ? "لحظة…" : "أبيها 🎟️"}
              </button>
            ) : (
              <Link href="/host" className="mt-1 w-full rounded-2xl bg-coffee px-5 py-3 text-lg font-bold text-paper">
                سجّل دخول أول
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** يطلع لما تخلص المرة المجانية للعبة وما فيه تذكرة */
export function Paywall({ game, onClose }: { game: string; onClose: () => void }) {
  const plans = usePlans();
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-title"
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-coffee/60 p-6"
      onClick={onClose}
    >
      <div
        className="pop-in flex w-full max-w-[860px] flex-col gap-5 rounded-[32px] bg-paper p-6 text-coffee shadow-xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center">
          <h2 id="paywall-title" className="font-display text-3xl sm:text-4xl">
            جرّبتوا {game} مجاناً 🎉
          </h2>
          <p className="mt-2 text-lg">عشان تكمّلون، تذكرة وحدة تفتح كل الألعاب لشاشتك:</p>
        </div>
        {plans?.plans.length ? <PlanCards plans={plans.plans} /> : <p className="text-center">لحظة…</p>}
        <p className="text-center text-sm opacity-80">
          الألعاب اللي ما جرّبتوها للحين، أول مرة فيها مجانية.
        </p>
        <button type="button" onClick={onClose} className="self-center rounded-2xl bg-sand px-8 py-3 text-lg font-bold">
          اختر لعبة ثانية
        </button>
      </div>
    </div>
  );
}
