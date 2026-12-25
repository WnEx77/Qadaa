import { type Card, RED, SUIT_SYM, rankOf, suitOf } from "@/lib/baloot";

/** ورقة بلوت. w = العرض بالبكسل، والطول ١٫٤ من العرض */
export default function BalootCard({
  card,
  w = 70,
  dim,
  lift,
  className = "",
}: {
  card: Card;
  w?: number;
  dim?: boolean;
  lift?: boolean;
  className?: string;
}) {
  const s = suitOf(card);
  const r = rankOf(card);
  const color = RED[s] ? "#C8102E" : "#22160F";
  return (
    <span
      dir="ltr"
      aria-label={`${r} ${SUIT_SYM[s]}`}
      className={`relative inline-flex shrink-0 select-none flex-col justify-between rounded-[12%/9%] border-2 border-coffee/25 bg-white font-bold shadow-[0_3px_0_rgba(59,36,24,0.25)] transition ${dim ? "opacity-40 grayscale-[60%]" : ""} ${lift ? "-translate-y-2" : ""} ${className}`}
      style={{ width: w, height: w * 1.4, color, padding: w * 0.07 }}
    >
      <span className="flex flex-col items-start leading-none" style={{ fontSize: w * 0.26 }}>
        <span>{r}</span>
        <span style={{ fontSize: w * 0.22 }}>{SUIT_SYM[s]}</span>
      </span>
      <span className="absolute inset-0 grid place-items-center leading-none" style={{ fontSize: w * 0.52 }}>
        {SUIT_SYM[s]}
      </span>
      <span className="flex rotate-180 flex-col items-start leading-none" style={{ fontSize: w * 0.26 }}>
        <span>{r}</span>
        <span style={{ fontSize: w * 0.22 }}>{SUIT_SYM[s]}</span>
      </span>
    </span>
  );
}

export function BalootBack({ w = 40, className = "" }: { w?: number; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-[12%/9%] border-2 border-paper bg-shemagh shadow-[0_2px_0_rgba(59,36,24,0.3)] ${className}`}
      style={{
        width: w,
        height: w * 1.4,
        backgroundImage: "repeating-linear-gradient(45deg, rgba(255,255,255,.18) 0 4px, transparent 4px 9px)",
      }}
    />
  );
}
