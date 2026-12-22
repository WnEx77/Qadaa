import { bigText } from "@/lib/guess";

type Mark = { id: string; value: number; emoji: string; color: string };

/**
 * خط أرقام لوغاريتمي: التخمينات والجواب الصح عليه.
 * لوغاريتمي لأن الأجوبة ممكن تكون ١٠ أو ١٠ مليون، والفرق «كم مرة» أهم من الفرق بالأرقام
 */
export default function NumberLine({ answer, marks, className = "" }: { answer: number; marks: Mark[]; className?: string }) {
  const vals = [answer, ...marks.map((m) => m.value)].filter((v) => v > 0);
  let lo = Math.log10(Math.min(...vals));
  let hi = Math.log10(Math.max(...vals));
  const span = Math.max(hi - lo, 0.6);
  const mid = (lo + hi) / 2;
  lo = mid - span * 0.62;
  hi = mid + span * 0.62;
  const pos = (v: number) => ((Math.log10(v) - lo) / (hi - lo)) * 100;

  // علامات على قوى العشرة (أو أنصافها لو المدى صغير)
  const ticks: number[] = [];
  const step = hi - lo > 2.5 ? 1 : hi - lo > 1 ? 0.5 : 0.25;
  for (let e = Math.ceil(lo / step) * step; e <= hi; e += step) {
    const v = 10 ** e;
    const nice = Number(v.toPrecision(1));
    if (!ticks.includes(nice) && pos(nice) > 3 && pos(nice) < 97) ticks.push(nice);
  }

  // اللي فوق بعض نرفعهم شوي عشان يبانون
  const placed: { m: Mark; x: number; row: number }[] = [];
  for (const m of [...marks].sort((a, b) => a.value - b.value)) {
    const x = pos(m.value);
    let row = 0;
    while (placed.some((p) => p.row === row && Math.abs(p.x - x) < 5.5)) row++;
    placed.push({ m, x, row: Math.min(row, 3) });
  }

  return (
    <div dir="ltr" className={`relative h-[260px] w-full ${className}`}>
      {/* الخط */}
      <div className="absolute inset-x-0 top-[170px] h-2 rounded-full bg-coffee/20" />
      {ticks.map((t) => (
        <div key={t} className="absolute top-[164px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${pos(t)}%` }}>
          <span className="h-5 w-[3px] rounded bg-coffee/30" />
          <span dir="rtl" className="mt-1 whitespace-nowrap text-[15px] opacity-60">
            {bigText(t)}
          </span>
        </div>
      ))}
      {/* التخمينات */}
      {placed.map(({ m, x, row }) => (
        <div
          key={m.id}
          className="pop-in absolute flex -translate-x-1/2 flex-col items-center"
          style={{ left: `${x}%`, top: `${118 - row * 38}px` }}
        >
          <span className="grid h-11 w-11 place-items-center rounded-full border-[3px] bg-white text-2xl shadow" style={{ borderColor: m.color }}>
            {m.emoji}
          </span>
          <span className="w-[3px]" style={{ background: m.color, height: `${10 + row * 38}px` }} />
        </div>
      ))}
      {/* الجواب */}
      <div className="absolute top-[150px] flex -translate-x-1/2 flex-col items-center" style={{ left: `${pos(answer)}%` }}>
        <span className="text-5xl drop-shadow">⭐</span>
        <span dir="rtl" className="mt-1 whitespace-nowrap rounded-full bg-saffron px-4 py-1 font-display text-2xl">
          {bigText(answer)}
        </span>
      </div>
    </div>
  );
}
