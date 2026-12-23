"use client";

import { type ReactNode, useRef, useState } from "react";
import { type GeoMap, MAPS } from "@/lib/geo-maps";

export type View = { x: number; y: number; w: number; h: number };
export const fullView = (M: GeoMap): View => ({ x: 0, y: 0, w: M.W, h: M.H });
/** خريطة السعودية كاملة (للاستخدام القديم) */
export const FULL_VIEW: View = fullView(MAPS.saudi);

/**
 * خريطة «وين الصورة؟» (السعودية أو الخليج أو العالم): الحدود والمدن. view يحدد وين ننظر (تكبير وتحريك).
 * الأسماء والنقاط تبقى بنفس الحجم على الشاشة مهما كبّرت.
 * children ياخذ k (كم وحدة خريطة = بكسل واحد تقريباً) عشان يرسم العلامات بحجم ثابت.
 */
export default function SaudiMap({
  view,
  pxWidth,
  children,
  className = "",
  svgRef,
  map: M = MAPS.saudi,
  labels = true,
  ...handlers
}: {
  map?: GeoMap;
  /** أسماء المدن: true دايم، "zoom" تطلع شوي شوي كل ما كبّرت (النقاط تبقى) */
  labels?: boolean | "zoom";
  view: View;
  /** عرض الخريطة على الشاشة بالبكسل (تقريباً) لحساب حجم الأسماء */
  pxWidth: number;
  children?: (k: number) => ReactNode;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
} & Omit<React.SVGProps<SVGSVGElement>, "children">) {
  const k = view.w / Math.max(200, pxWidth);
  return (
    <svg
      ref={svgRef}
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      className={className}
      role="img"
      aria-label={M.id === "saudi" ? "خريطة السعودية" : M.id === "gulf" ? "خريطة الخليج" : "خريطة العالم"}
      {...handlers}
    >
      <rect x={-2000} y={-2000} width={M.W + 4000} height={M.H + 4000} fill="#bfe3f2" />
      {M.neigh.map((d, i) => (
        <path key={`n${i}`} d={d} fill="#ece3d4" stroke="#cdbda6" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {M.regions.map((d, i) => (
        <path key={`r${i}`} d={d} fill="#fff6e9" stroke="#c9951a" strokeWidth={M.id === "world" ? 0.8 : 1.4} vectorEffect="non-scaling-stroke" />
      ))}
      {visibleCities(M, view).map((c) => (
        <g key={c.name} pointerEvents="none">
          <circle cx={c.x} cy={c.y} r={(c.tier === 1 ? 4 : 3) * k} fill="#3b2418" />
          {labelShown(c, M, view, labels) && <text
            x={c.x}
            y={c.y - 7 * k}
            fontSize={(c.tier === 1 ? 15 : 12.5) * k}
            textAnchor="middle"
            fill="#3b2418"
            stroke="#fff6e9"
            strokeWidth={3.5 * k}
            paintOrder="stroke"
            fontFamily="Rubik, sans-serif"
            fontWeight={c.tier === 1 ? 700 : 500}
          >
            {c.name}
          </text>}
        </g>
      ))}
      {children?.(k)}
    </svg>
  );
}

/** المدن اللي تبان على هالتكبير */
export function visibleCities(M: GeoMap, view: View) {
  const zoom = M.W / view.w;
  const show = (tier: number) => tier === 1 || (tier === 2 && zoom >= M.tierZoom[0]) || (tier === 3 && zoom >= M.tierZoom[1]);
  return M.cities.filter((c) => show(c.tier));
}

/**
 * اسم المدينة يبان؟ في وضع "zoom": على الخريطة كاملة بدون أسماء،
 * وكل ما كبّرت تطلع أسماء المدن الكبيرة ثم الأصغر، عشان الخريطة ما تصير كلها أسامي
 */
export function labelShown(c: { tier: number }, M: GeoMap, view: View, labels: boolean | "zoom") {
  if (labels !== "zoom") return labels;
  const zoom = M.W / view.w;
  const need = c.tier === 1 ? 1.5 : c.tier === 2 ? M.tierZoom[0] * 1.4 : M.tierZoom[1] * 1.3;
  return zoom >= need;
}

/**
 * لمسة قريبة من مدينة (على نقطتها أو اسمها) تنحط على المدينة نفسها،
 * عشان اللي يضغط على اسم «الكويت» ما ينحط دبوسه فوقها بمسافة.
 */
export function snapToCity(x: number, y: number, M: GeoMap, view: View, k: number, labels: boolean | "zoom") {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const c of visibleCities(M, view)) {
    const onDot = Math.hypot(x - c.x, y - c.y) / k;
    // الاسم فوق النقطة: مستطيل تقريبي عرضه حسب طول الاسم
    const w = (c.name.length * (c.tier === 1 ? 8 : 7)) / 2;
    const onLabel =
      labelShown(c, M, view, labels) && Math.abs(x - c.x) / k <= w && (c.y - y) / k >= 2 && (c.y - y) / k <= 22 ? 0 : Infinity;
    const d = Math.min(onDot <= 12 ? onDot : Infinity, onLabel);
    if (d < bestD) {
      bestD = d;
      best = { x: c.x, y: c.y };
    }
  }
  return best ?? { x, y };
}

/** علامة دبوس فوق الخريطة */
export function Pin({ x, y, k, color = "#d62839", label }: { x: number; y: number; k: number; color?: string; label?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M0 0 C-4 -10 -14 -16 -14 -27 A14 14 0 1 1 14 -27 C14 -16 4 -10 0 0 Z" fill={color} stroke="#3b2418" strokeWidth={2.5} />
      {label ? (
        <text y={-22} textAnchor="middle" fontSize={15}>
          {label}
        </text>
      ) : (
        <circle cy={-27} r={5} fill="#fff6e9" />
      )}
    </g>
  );
}

/** نجمة مكان الصورة الصح */
export function Star({ x, y, k }: { x: number; y: number; k: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 8 : 18;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <polygon points={pts} fill="#ffc93c" stroke="#3b2418" strokeWidth={2.5} />
    </g>
  );
}

/** نحوّل نقطة على الشاشة لنقطة على الخريطة (preserveAspectRatio الافتراضي: الوسط مع الاحتواء) */
export function screenToMap(svg: SVGSVGElement, view: View, clientX: number, clientY: number) {
  const r = svg.getBoundingClientRect();
  const s = Math.min(r.width / view.w, r.height / view.h);
  const ox = (r.width - view.w * s) / 2;
  const oy = (r.height - view.h * s) / 2;
  return { x: view.x + (clientX - r.left - ox) / s, y: view.y + (clientY - r.top - oy) / s };
}

/** خريطة تتحرك وتكبر باللمس (إصبع يحرك، إصبعين يكبرون، لمسة تحط الدبوس) */
export function useMapGestures(onTap: (x: number, y: number) => void, M: GeoMap = MAPS.saudi) {
  const [view, setView] = useState<View>(() => fullView(M));
  const svg = useRef<SVGSVGElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const last = useRef<{ cx: number; cy: number; d: number } | null>(null);

  const clamp = (v: View): View => {
    const w = Math.min(M.W, Math.max(M.W / M.maxZoom, v.w));
    const h = (v.h / v.w) * w;
    return {
      w,
      h,
      x: Math.min(M.W - w * 0.3, Math.max(-w * 0.7, v.x)),
      y: Math.min(M.H - h * 0.3, Math.max(-h * 0.7, v.y)),
    };
  };

  const zoomAt = (factor: number, mx: number, my: number) =>
    setView((v) => {
      const n = clamp({ ...v, w: v.w / factor, h: v.h / factor });
      const f = n.w / v.w;
      return clamp({ ...n, x: mx - (mx - v.x) * f, y: my - (my - v.y) * f });
    });

  const center = () => {
    const a = [...pts.current.values()];
    const cx = a.reduce((s, p) => s + p.x, 0) / a.length;
    const cy = a.reduce((s, p) => s + p.y, 0) / a.length;
    const d = a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0;
    return { cx, cy, d };
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.current.size === 1) moved.current = 0;
      last.current = center();
    },
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => {
      if (!pts.current.has(e.pointerId) || !svg.current) return;
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const now = center();
      const prev = last.current ?? now;
      last.current = now;
      moved.current += Math.hypot(now.cx - prev.cx, now.cy - prev.cy);
      const el = svg.current;
      setView((v) => {
        const r = el.getBoundingClientRect();
        const s = Math.min(r.width / v.w, r.height / v.h);
        let n = { ...v, x: v.x - (now.cx - prev.cx) / s, y: v.y - (now.cy - prev.cy) / s };
        if (now.d && prev.d) {
          const f = now.d / prev.d;
          const m = screenToMap(el, n, now.cx, now.cy);
          const z = clamp({ ...n, w: n.w / f, h: n.h / f });
          const g = z.w / n.w;
          n = { ...z, x: m.x - (m.x - n.x) * g, y: m.y - (m.y - n.y) * g };
          moved.current += 20;
        }
        return clamp(n);
      });
    },
    onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => {
      const single = pts.current.size === 1;
      pts.current.delete(e.pointerId);
      last.current = pts.current.size ? center() : null;
      if (single && moved.current < 8 && svg.current) {
        const m = screenToMap(svg.current, view, e.clientX, e.clientY);
        onTap(m.x, m.y);
      }
    },
    onPointerCancel: (e: React.PointerEvent<SVGSVGElement>) => {
      pts.current.delete(e.pointerId);
      last.current = null;
    },
    onWheel: (e: React.WheelEvent<SVGSVGElement>) => {
      if (!svg.current) return;
      const m = screenToMap(svg.current, view, e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.25 : 0.8, m.x, m.y);
    },
  };

  const zoomButton = (factor: number) => zoomAt(factor, view.x + view.w / 2, view.y + view.h / 2);
  return { view, setView, svg, handlers, zoomButton };
}
