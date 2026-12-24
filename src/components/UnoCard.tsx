import { COLOR_HEX, type UnoCard as Card, type UnoColor } from "@/lib/uno";

const ar = (n: number) => n.toLocaleString("ar-SA");

/** الرمز اللي بوسط الورقة */
function face(c: Card): string {
  switch (c.kind) {
    case "num":
      return ar(c.n ?? 0);
    case "skip":
      return "⊘";
    case "rev":
      return "⇄";
    case "draw2":
      return "+٢";
    case "wild":
      return "";
    case "wild4":
      return "+٤";
  }
}

const WHEEL = `conic-gradient(${COLOR_HEX.r} 0 25%, ${COLOR_HEX.y} 0 50%, ${COLOR_HEX.g} 0 75%, ${COLOR_HEX.b} 0)`;

/** ورقة أونو قعدة. w = العرض بالبكسل، والطول ١٫٤٥ من العرض */
export default function UnoCard({
  card,
  w = 90,
  chosen,
  dim,
  className = "",
}: {
  card: Card;
  w?: number;
  /** لون الملوّنة بعد ما انلعبت */
  chosen?: UnoColor | null;
  dim?: boolean;
  className?: string;
}) {
  const wild = card.kind === "wild" || card.kind === "wild4";
  const bg = wild
    ? chosen
      ? COLOR_HEX[chosen]
      : "#3B2418"
    : COLOR_HEX[card.color ?? "r"];
  const f = face(card);
  const small =
    card.kind === "draw2" || card.kind === "wild4" ? w * 0.36 : w * 0.5;
  return (
    <div
      className={`relative shrink-0 select-none rounded-[14%] border-[3px] border-coffee shadow-[0_4px_0_rgba(59,36,24,.35)] transition ${dim ? "opacity-40 saturate-50" : ""} ${className}`}
      style={{ width: w, height: w * 1.45, background: bg }}
      aria-label={undefined}
    >
      {/* إطار السدو المنقّط */}
      <div className="absolute inset-[7%] rounded-[10%] border-2 border-dashed border-white/70" />
      {wild && (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white"
          style={{ width: w * 0.62, height: w * 0.62, background: WHEEL }}
        />
      )}
      {f && (
        <span
          dir="ltr"
          className="absolute inset-0 flex items-center justify-center font-display leading-none text-white"
          style={{
            fontSize: wild ? w * 0.34 : small,
            WebkitTextStroke: `${Math.max(1, w / 40)}px #3B2418`,
            paintOrder: "stroke",
          }}
        >
          {f}
        </span>
      )}
      {f && (
        <>
          <span
            dir="ltr"
            className="absolute right-[11%] top-[7%] font-display leading-none text-white"
            style={{ fontSize: w * 0.17 }}
          >
            {f}
          </span>
          <span
            dir="ltr"
            className="absolute bottom-[7%] left-[11%] rotate-180 font-display leading-none text-white"
            style={{ fontSize: w * 0.17 }}
          >
            {f}
          </span>
        </>
      )}
    </div>
  );
}

/** ظهر الورقة: للكومة والأوراق اللي بيد الباقين */
export function UnoBack({
  w = 90,
  className = "",
  bare,
}: {
  w?: number;
  className?: string;
  bare?: boolean;
}) {
  return (
    <div
      className={`relative shrink-0 rounded-[14%] border-[3px] border-coffee bg-coffee shadow-[0_4px_0_rgba(59,36,24,.35)] ${className}`}
      style={{ width: w, height: w * 1.45 }}
    >
      {!bare && (
        <div className="absolute inset-[7%] rounded-[10%] border-2 border-dashed border-saffron/80" />
      )}
      {!bare && (
        <span
          className="absolute inset-0 flex -rotate-12 items-center justify-center font-display leading-none text-saffron"
          style={{ fontSize: w * 0.26 }}
        >
          أونو
        </span>
      )}
    </div>
  );
}
