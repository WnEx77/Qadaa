"use client";

import { useEffect, useId, useRef } from "react";

export type Mood = "happy" | "wow" | "think" | "sad";

type Face = {
  browL: string;
  browR: string;
  eyeRy: number;
  px: number;
  py: number;
  mouth: string;
  tongue: string;
  arm: string;
  hx: number;
  hy: number;
};

const FACES: Record<Mood, Face> = {
  happy: {
    browL: "M80 140 Q91 133 102 140",
    browR: "M118 140 Q129 133 140 140",
    eyeRy: 13,
    px: 2,
    py: 162,
    mouth: "M94 178 Q110 200 126 178 Z",
    tongue: "M103 188 Q110 195 117 188 Q110 184 103 188 Z",
    arm: "M174 172 L196 142",
    hx: 198,
    hy: 136,
  },
  wow: {
    browL: "M79 136 Q91 126 103 134",
    browR: "M117 134 Q129 126 141 136",
    eyeRy: 15,
    px: 0,
    py: 160,
    mouth: "M102 182 Q110 170 118 182 Q118 198 110 198 Q102 198 102 182 Z",
    tongue: "M106 192 Q110 196 114 192 Z",
    arm: "M174 166 L194 128",
    hx: 196,
    hy: 122,
  },
  think: {
    browL: "M80 142 Q91 138 102 142",
    browR: "M118 136 Q129 130 140 138",
    eyeRy: 12,
    px: 4,
    py: 156,
    mouth: "M100 186 Q110 182 122 184 Q110 188 100 186 Z",
    tongue: "",
    arm: "M172 182 Q170 204 152 206",
    hx: 148,
    hy: 206,
  },
  sad: {
    browL: "M82 136 Q91 140 102 144",
    browR: "M118 144 Q129 140 138 136",
    eyeRy: 12,
    px: 0,
    py: 164,
    mouth: "M98 190 Q110 178 122 190 Q110 186 98 190 Z",
    tongue: "",
    arm: "M172 182 L186 206",
    hx: 188,
    hy: 212,
  },
};

/** دلّول: دلّة القهوة، شخصية قعدة */
export default function Dallool({
  mood = "happy",
  className,
  title = "دلّول",
  x,
  y,
  width,
  height,
  children,
}: {
  mood?: Mood;
  className?: string;
  title?: string;
  /** لما يكون داخل مشهد: مكانه وحجمه بإحداثيات المشهد */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** إكسسوارات فوقه (قبعة، نظارة…) بإحداثيات دلّول ٢٢٠×٢٦٠ */
  children?: React.ReactNode;
}) {
  const f = FACES[mood];
  const ink = "#3B2418";
  const svgRef = useRef<SVGSVGElement>(null);
  // كل دلّول يرمش بوقت مختلف عشان ما يرمشون كلهم مع بعض
  const uid = useId();
  const blinkDelay = ([...uid].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) % 40) / 10;
  const eyesRef = useRef<SVGGElement>(null);

  // العيون تلحق الماوس: نحرّك البؤبؤ مباشرة بدون إعادة رسم
  useEffect(() => {
    const svg = svgRef.current;
    const eyes = eyesRef.current;
    if (!svg || !eyes || !window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = svg.getBoundingClientRect();
        if (!r.width) return;
        const scale = r.width / 220;
        const cx = r.left + 110 * scale;
        const cy = r.top + 160 * scale;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, dist / (160 * scale));
        const x = (dx / dist) * 5 * pull - f.px;
        const y = (dy / dist) * 5 * pull - (f.py - 160);
        eyes.setAttribute(
          "transform",
          `translate(${x.toFixed(2)} ${y.toFixed(2)})`,
        );
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [f.px, f.py]);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 220 260"
      className={className}
      x={x}
      y={y}
      width={width}
      height={height}
      overflow="visible"
      {...(x === undefined
        ? { role: "img", "aria-label": title }
        : { "aria-hidden": true })}
    >
      <defs>
        <pattern id="shmg" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect width="10" height="10" fill="#D62839" />
          <path d="M0 5h10M5 0v10" stroke="#FFF6E9" strokeWidth="2.2" />
          <rect x="3.5" y="3.5" width="3" height="3" fill="#D62839" />
        </pattern>
      </defs>
      {/* hop: قفزة صغيرة كل ما تغيّر تعبيره – float: يطفو بهدوء */}
      <g key={mood} className="dallool-hop">
        <g
          className="dallool-float"
          style={{ animationDelay: `${blinkDelay * 0.7}s` }}
        >
          <g
            stroke={ink}
            strokeWidth="5"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            <path
              d="M150 142 C196 136 200 92 140 94"
              fill="none"
              strokeWidth="10"
            />
            <path
              d="M150 142 C196 136 200 92 140 94"
              fill="none"
              stroke="#E9B44C"
              strokeWidth="3"
            />
            <path
              d="M74 150 C50 140 30 110 12 78 C34 90 56 108 82 130 Z"
              fill="#E9B44C"
            />
            <ellipse cx="110" cy="236" rx="52" ry="11" fill="#C98F2A" />
            <path
              d="M62 232 C38 200 38 150 70 128 L150 128 C182 150 182 200 158 232 Z"
              fill="#F2C35B"
            />
            <path
              d="M82 128 C86 110 90 98 94 88 L126 88 C130 98 134 110 138 128 Z"
              fill="#E9B44C"
            />
            <path d="M86 88 C86 62 134 62 134 88 Z" fill="#F2C35B" />
            <path d="M110 64 L103 42 C107 32 113 32 117 42 Z" fill="#E9B44C" />
            <circle cx="110" cy="30" r="7" fill="#E9B44C" />
            <path d="M47 200 L173 200 L169 216 L51 216 Z" fill="url(#shmg)" />
            <path d={f.arm} fill="none" />
            <circle cx={f.hx} cy={f.hy} r="9" fill="#F2C35B" />
          </g>
          <path
            d={f.browL}
            stroke={ink}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={f.browR}
            stroke={ink}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          {/* رمشة كل كم ثانية */}
          <g
            className="dallool-blink"
            style={{ animationDelay: `${blinkDelay}s` }}
          >
            <ellipse
              cx="91"
              cy="160"
              rx="12"
              ry={f.eyeRy}
              fill="#fff"
              stroke={ink}
              strokeWidth="4"
            />
            <ellipse
              cx="129"
              cy="160"
              rx="12"
              ry={f.eyeRy}
              fill="#fff"
              stroke={ink}
              strokeWidth="4"
            />
            <g ref={eyesRef} style={{ transition: "transform 120ms ease-out" }}>
              <circle cx={91 + f.px} cy={f.py} r="5.5" fill={ink} />
              <circle cx={129 + f.px} cy={f.py} r="5.5" fill={ink} />
              <circle cx={93 + f.px} cy={f.py - 2} r="1.8" fill="#fff" />
              <circle cx={131 + f.px} cy={f.py - 2} r="1.8" fill="#fff" />
            </g>
          </g>
          <ellipse
            cx="74"
            cy="182"
            rx="10"
            ry="6"
            fill="#FF8FA3"
            fillOpacity="0.75"
          />
          <ellipse
            cx="146"
            cy="182"
            rx="10"
            ry="6"
            fill="#FF8FA3"
            fillOpacity="0.75"
          />
          <path
            d={f.mouth}
            fill={ink}
            stroke={ink}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {f.tongue && <path d={f.tongue} fill="#FF6B81" />}
          {children}
        </g>
      </g>
    </svg>
  );
}
