import Dallool, { type Mood } from "./Dallool";

/**
 * مشاهد دلّول: رسمة لكل لعبة ولكل فئة.
 * كل مشهد ٣٢٠×٢٠٠، ودلّول داخله بنفس شكله في باقي الموقع.
 */

const INK = "#3B2418";
const C = {
  saffron: "#FFC93C",
  shemagh: "#D62839",
  cardamom: "#3FA34D",
  coffee: INK,
  paper: "#FFF6E9",
  mint: "#CDEBCF",
  rose: "#FFD9DD",
  sand: "#F3E6D1",
  gold: "#F2C35B",
  goldDark: "#C98F2A",
  sky: "#CFE8F5",
  night: "#2B1B12",
};
const line = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const ar = (n: number | string) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);

/** دلّول داخل المشهد: x,y أعلى يسار، w العرض */
function D({
  x,
  y,
  w = 120,
  mood = "happy",
  children,
}: {
  x: number;
  y: number;
  w?: number;
  mood?: Mood;
  children?: React.ReactNode;
}) {
  return (
    <Dallool x={x} y={y} width={w} height={(w * 260) / 220} mood={mood}>
      {children}
    </Dallool>
  );
}

/* ───────── إكسسوارات (بإحداثيات دلّول ٢٢٠×٢٦٠) ───────── */

function DetectiveHat() {
  return (
    <g {...line}>
      <ellipse cx="110" cy="86" rx="58" ry="11" fill="#8C5A32" />
      <path d="M72 88 Q72 26 110 24 Q148 26 148 88 Z" fill="#A8794B" />
      <path d="M73 74 L147 74" stroke={INK} strokeWidth="8" />
      <path d="M110 24 L110 14" />
    </g>
  );
}

function SafariHat() {
  return (
    <g {...line}>
      <ellipse cx="110" cy="86" rx="66" ry="13" fill="#E8D3A6" />
      <path d="M76 88 Q76 30 110 28 Q144 30 144 88 Z" fill={C.sand} />
      <path d="M77 76 L143 76" stroke={C.cardamom} strokeWidth="8" />
    </g>
  );
}

function HardHat() {
  return (
    <g {...line}>
      <path d="M66 90 Q66 24 110 22 Q154 24 154 90 Z" fill={C.saffron} />
      <path d="M56 90 L164 90 L164 100 L56 100 Z" fill={C.saffron} />
      <path d="M110 24 L110 90 M92 30 L96 90 M128 30 L124 90" strokeWidth="3" />
    </g>
  );
}

/** غترة حمراء وعقال */
function Ghutra() {
  return (
    <g {...line}>
      <path
        d="M68 96 Q60 26 110 22 Q160 26 152 96 L168 150 L148 146 L138 100 L82 100 L72 146 L52 150 Z"
        fill="url(#shmg)"
      />
      <ellipse cx="110" cy="56" rx="40" ry="9" fill="none" stroke={INK} strokeWidth="7" />
      <ellipse cx="110" cy="68" rx="42" ry="9" fill="none" stroke={INK} strokeWidth="7" />
    </g>
  );
}

function Goggles() {
  return (
    <g {...line}>
      <path d="M58 158 L74 158 M146 158 L162 158" strokeWidth="7" stroke="#3FA34D" />
      <circle cx="91" cy="160" r="19" fill="#BFE8FF" fillOpacity="0.35" strokeWidth="5" />
      <circle cx="129" cy="160" r="19" fill="#BFE8FF" fillOpacity="0.35" strokeWidth="5" />
      <path d="M108 160 L112 160" strokeWidth="5" />
    </g>
  );
}

function Sunglasses() {
  return (
    <g {...line}>
      <path d="M72 148 L108 148 L106 166 Q90 176 76 166 Z" fill={INK} />
      <path d="M112 148 L148 148 L144 166 Q130 176 114 166 Z" fill={INK} />
      <path d="M108 152 L112 152 M72 150 L60 146 M148 150 L160 146" />
      <path d="M80 154 L90 154" stroke="#fff" strokeWidth="3" />
      <path d="M120 154 L130 154" stroke="#fff" strokeWidth="3" />
    </g>
  );
}

function ReadingGlasses() {
  return (
    <g {...line} fill="none">
      <circle cx="91" cy="162" r="16" />
      <circle cx="129" cy="162" r="16" />
      <path d="M107 160 Q110 156 113 160 M75 158 L62 152 M145 158 L158 152" />
    </g>
  );
}

function Medal() {
  return (
    <g {...line}>
      <path d="M84 130 L104 196 L116 196 L136 130 L124 130 L110 180 L96 130 Z" fill={C.shemagh} />
      <circle cx="110" cy="206" r="16" fill={C.saffron} />
      <path d="M110 197 L112 204 L119 204 L113 209 L115 216 L110 211 L105 216 L107 209 L101 204 L108 204 Z" fill={C.goldDark} strokeWidth="1.5" />
    </g>
  );
}

function TapeX() {
  return (
    <g {...line} strokeWidth="3">
      <rect x="84" y="180" width="52" height="13" rx="3" fill={C.sand} transform="rotate(-18 110 186)" />
      <rect x="84" y="180" width="52" height="13" rx="3" fill={C.sand} transform="rotate(18 110 186)" />
    </g>
  );
}

function Fedora() {
  return (
    <g {...line}>
      <ellipse cx="110" cy="84" rx="62" ry="12" fill="#2A2A2A" />
      <path d="M74 86 Q70 36 96 32 Q110 42 124 32 Q150 36 146 86 Z" fill="#2A2A2A" />
      <path d="M75 72 L145 72" stroke={C.shemagh} strokeWidth="9" />
    </g>
  );
}

function Hex({ x, y, r = 22, fill, letter }: { x: number; y: number; r?: number; fill: string; letter?: string }) {
  const pts = Array.from({ length: 6 }, (_, k) => {
    const a = (Math.PI / 180) * (60 * k - 90);
    return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return (
    <g>
      <polygon points={pts} fill={fill} {...line} strokeWidth={3} />
      {letter && (
        <text x={x} y={y + 8} textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={INK}>
          {letter}
        </text>
      )}
    </g>
  );
}

/* ───────── عناصر مشتركة بإحداثيات المشهد ───────── */

function Sparkles({ pts, color = C.paper }: { pts: [number, number, number][]; color?: string }) {
  return (
    <g fill={color}>
      {pts.map(([x, y, r], i) => (
        <path key={i} d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} />
      ))}
    </g>
  );
}

function Finjan({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...line} strokeWidth={3.5}>
      <path d="M-16 -18 L16 -18 L11 4 Q0 10 -11 4 Z" fill={C.paper} />
      <path d="M-15 -12 L15 -12" stroke={C.shemagh} strokeWidth="3" />
      <ellipse cx="0" cy="-18" rx="16" ry="4" fill="#8C5A32" />
    </g>
  );
}

function Dice({ x, y, s = 1, r = 0, fill = C.paper, pips = 5 }: { x: number; y: number; s?: number; r?: number; fill?: string; pips?: number }) {
  const P: Record<number, [number, number][]> = {
    1: [[0, 0]],
    3: [[-9, -9], [0, 0], [9, 9]],
    5: [[-9, -9], [9, -9], [0, 0], [-9, 9], [9, 9]],
    6: [[-9, -10], [9, -10], [-9, 0], [9, 0], [-9, 10], [9, 10]],
  };
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <rect x="-20" y="-20" width="40" height="40" rx="9" fill={fill} {...line} />
      {(P[pips] ?? P[5]).map(([a, b], i) => (
        <circle key={i} cx={a} cy={b} r="4" fill={INK} />
      ))}
    </g>
  );
}

function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...line}>
      <path d="M-5 0 Q-2 -50 4 -96 L12 -96 Q8 -50 7 0 Z" fill="#A8794B" />
      <path d="M8 -96 Q-30 -112 -52 -86 Q-26 -98 8 -92 Z" fill={C.cardamom} />
      <path d="M8 -96 Q46 -114 66 -86 Q40 -98 8 -92 Z" fill={C.cardamom} />
      <path d="M8 -96 Q-18 -132 -44 -126 Q-14 -116 8 -94 Z" fill={C.cardamom} />
      <path d="M8 -96 Q34 -134 58 -124 Q30 -116 8 -94 Z" fill={C.cardamom} />
      <circle cx="2" cy="-88" r="5" fill="#8C5A32" />
      <circle cx="12" cy="-86" r="5" fill="#8C5A32" />
    </g>
  );
}

/* ───────── المشاهد ───────── */

const scenes: Record<string, React.ReactNode> = {
  /* الألعاب */
  board: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      <rect y="160" width="320" height="40" fill="#E3CFAF" />
      {/* التلفزيون ولوحة التحدي */}
      <rect x="160" y="16" width="148" height="96" rx="10" fill={INK} />
      <rect x="168" y="24" width="132" height="80" rx="5" fill="#4A2E20" />
      {[0, 1, 2].map((c) =>
        [0, 1].map((r) => {
          const done = (c + r) % 3 === 0;
          return (
            <g key={`${c}${r}`}>
              <rect
                x={174 + c * 42}
                y={30 + r * 36}
                width="36"
                height="30"
                rx="5"
                fill={done ? (r ? C.mint : C.saffron) : C.paper}
              />
              <text x={192 + c * 42} y={51 + r * 36} textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="15" fill={INK}>
                {ar((r + 1) * 200 + (c === 2 ? 200 : 0))}
              </text>
            </g>
          );
        }),
      )}
      <path d="M220 112 L216 130 M248 112 L252 130 M206 130 L262 130" {...line} />
      {/* الكنبة من ورا */}
      <path d="M8 104 Q8 88 26 88 L136 88 Q154 88 154 104 L154 150 L8 150 Z" fill={C.shemagh} {...line} />
      <D x={24} y={14} w={112} mood="wow" />
      {/* الكنبة من قدام */}
      <path d="M2 140 Q2 120 18 120 Q30 120 30 136 L132 136 Q132 120 144 120 Q160 120 160 140 L160 176 L2 176 Z" fill={C.shemagh} {...line} />
      <path d="M30 150 L132 150" stroke="#B01F2E" strokeWidth="3" />
      <path d="M12 176 L12 186 M150 176 L150 186" {...line} />
      <Finjan x={292} y={168} />
    </>
  ),
  fastest: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <g stroke={INK} strokeWidth="4" strokeLinecap="round" opacity="0.35">
        <path d="M14 60 L70 60 M24 88 L64 88 M8 116 L58 116 M20 144 L60 144" />
      </g>
      <path d="M244 18 L214 96 L240 96 L222 170 L290 78 L262 78 L284 18 Z" fill={C.saffron} {...line} />
      {/* ساعة الإيقاف */}
      <g {...line}>
        <rect x="58" y="22" width="16" height="10" rx="2" fill={C.shemagh} />
        <circle cx="66" cy="62" r="28" fill={C.paper} />
        <path d="M66 62 L66 44 M66 62 L80 70" />
      </g>
      <D x={96} y={50} w={118} mood="happy">
        {/* جوال باليد */}
        <g transform="rotate(14 205 112)" {...line}>
          <rect x="186" y="72" width="40" height="72" rx="8" fill={INK} />
          <rect x="191" y="80" width="30" height="13" rx="3" fill={C.shemagh} />
          <rect x="191" y="96" width="30" height="13" rx="3" fill="#2F7DD1" />
          <rect x="191" y="112" width="30" height="13" rx="3" fill={C.saffron} />
          <rect x="191" y="128" width="30" height="10" rx="3" fill={C.cardamom} />
        </g>
      </D>
      <Sparkles pts={[[300, 140, 8], [30, 180, 6], [190, 24, 7]]} color={C.paper} />
    </>
  ),
  outsider: (
    <>
      <rect width="320" height="200" fill={C.night} />
      <path d="M200 0 L320 0 L320 200 L120 200 Z" fill={C.saffron} opacity="0.18" />
      <ellipse cx="220" cy="186" rx="80" ry="12" fill={C.saffron} opacity="0.25" />
      {/* ثلاث فناجيل وواحد شاهي مختلف */}
      <Finjan x={34} y={176} />
      <Finjan x={76} y={176} />
      <g {...line} strokeWidth={3.5}>
        <path d="M104 146 L128 146 L124 180 L108 180 Z" fill="#C0392B" fillOpacity="0.85" />
        <path d="M104 146 L128 146" />
      </g>
      <Finjan x={160} y={176} />
      <g>
        <circle cx="116" cy="118" r="17" fill={C.paper} {...line} strokeWidth={3} />
        <text x="116" y="128" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="26" fill={C.shemagh}>
          ؟
        </text>
      </g>
      <D x={184} y={52} w={118} mood="think">
        <DetectiveHat />
      </D>
      {/* عدسة مكبرة */}
      <g {...line}>
        <path d="M250 150 L282 182" strokeWidth="9" />
        <path d="M250 150 L282 182" stroke="#8C5A32" strokeWidth="4" />
        <circle cx="238" cy="138" r="20" fill="#BFE8FF" fillOpacity="0.45" strokeWidth="6" />
      </g>
      <Sparkles pts={[[30, 30, 5], [90, 50, 4], [150, 20, 5], [60, 90, 3]]} color={C.saffron} />
    </>
  ),
  top10: (
    <>
      <rect width="320" height="200" fill={C.rose} />
      <rect x="150" y="14" width="156" height="172" rx="14" fill={C.paper} {...line} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <circle cx="282" cy={38 + i * 32} r="12" fill={i === 0 ? C.saffron : C.sand} {...line} strokeWidth={3} />
          <text x="282" y={44 + i * 32} textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="15" fill={INK}>
            {ar(i + 1)}
          </text>
          <rect x={164 + i * 14} y={30 + i * 32} width={96 - i * 14} height="16" rx="8" fill={[C.shemagh, C.saffron, C.cardamom, "#2F7DD1", "#B07CC6"][i]} />
        </g>
      ))}
      <D x={18} y={50} w={118} mood="happy" />
      <g fill={C.shemagh}>
        <rect x="30" y="30" width="8" height="8" transform="rotate(20 34 34)" />
        <rect x="120" y="22" width="8" height="8" fill={C.cardamom} transform="rotate(-15 124 26)" />
        <circle cx="100" cy="44" r="4" fill="#2F7DD1" />
        <rect x="16" y="88" width="8" height="8" fill={C.saffron} transform="rotate(35 20 92)" />
      </g>
    </>
  ),
  "no-word": (
    <>
      <rect width="320" height="200" fill={C.paper} />
      <rect y="168" width="320" height="32" fill={C.sand} />
      {/* فقاعة كلام فيها كلمة ممنوعة */}
      <g {...line}>
        <path d="M168 24 Q168 12 180 12 L292 12 Q304 12 304 24 L304 82 Q304 94 292 94 L214 94 L196 112 L200 94 L180 94 Q168 94 168 82 Z" fill="#fff" />
      </g>
      <rect x="186" y="34" width="62" height="12" rx="6" fill={C.sand} />
      <rect x="186" y="58" width="96" height="12" rx="6" fill={C.sand} />
      <rect x="256" y="34" width="32" height="12" rx="6" fill={C.sand} />
      <g {...line} stroke={C.shemagh} strokeWidth="7">
        <circle cx="236" cy="52" r="30" fill="none" />
        <path d="M215 31 L257 73" />
      </g>
      <D x={40} y={46} w={120} mood="wow">
        <TapeX />
      </D>
      {/* ساعة رملية */}
      <g transform="translate(262 128)" {...line}>
        <path d="M-20 0 L20 0 M-20 52 L20 52" strokeWidth="6" />
        <path d="M-15 2 L15 2 Q15 20 2 26 Q15 32 15 50 L-15 50 Q-15 32 -2 26 Q-15 20 -15 2 Z" fill="#E6F6FF" />
        <path d="M-9 12 L9 12 L1 24 L-1 24 Z M-11 48 Q0 34 11 48 Z" fill={C.saffron} strokeWidth="2" />
      </g>
    </>
  ),
  daily: (
    <>
      <rect width="320" height="200" fill={C.night} />
      <path d="M268 22 A26 26 0 1 0 292 62 A20 20 0 1 1 268 22 Z" fill={C.saffron} />
      <Sparkles pts={[[30, 30, 6], [110, 20, 4], [200, 40, 5], [300, 120, 4], [150, 70, 3]]} color={C.paper} />
      {/* التقويم */}
      <g {...line}>
        <rect x="164" y="60" width="96" height="104" rx="10" fill={C.paper} />
        <path d="M164 70 Q164 60 174 60 L250 60 Q260 60 260 70 L260 88 L164 88 Z" fill={C.shemagh} />
        <path d="M186 52 L186 68 M238 52 L238 68" strokeWidth="6" />
      </g>
      <text x="212" y="146" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="46" fill={INK}>
        {ar(10)}
      </text>
      <D x={36} y={50} w={118} mood="happy" />
    </>
  ),

  duel: (
    <>
      <rect width="320" height="200" fill={C.shemagh} />
      <path d="M190 0 L320 0 L320 200 L130 200 Z" fill="#2B6CB0" />
      <Sparkles pts={[[24, 24, 5], [292, 28, 5], [150, 18, 4], [300, 170, 4], [20, 176, 4]]} color={C.paper} />
      {/* سيفين متقاطعين */}
      <g {...line} strokeWidth={3}>
        <g transform="rotate(35 160 70)">
          <rect x="156" y="20" width="9" height="70" rx="3" fill="#E6EEF3" />
          <rect x="146" y="88" width="29" height="8" rx="3" fill={C.saffron} />
          <rect x="157" y="96" width="7" height="18" rx="3" fill="#8C5A32" />
        </g>
        <g transform="rotate(-35 160 70)">
          <rect x="156" y="20" width="9" height="70" rx="3" fill="#E6EEF3" />
          <rect x="146" y="88" width="29" height="8" rx="3" fill={C.saffron} />
          <rect x="157" y="96" width="7" height="18" rx="3" fill="#8C5A32" />
        </g>
      </g>
      <text x="160" y="186" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="34" fill={C.paper} stroke={INK} strokeWidth="5" paintOrder="stroke">
        {ar(1)} ضد {ar(1)}
      </text>
      <D x={8} y={52} w={104} mood="happy" />
      <g transform="translate(320 0) scale(-1 1)">
        <D x={8} y={52} w={104} mood="think">
          <Sunglasses />
        </D>
      </g>
    </>
  ),

  baloot: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <ellipse cx="226" cy="118" rx="88" ry="58" fill="#3f8f4e" stroke="#2f6b3a" strokeWidth="6" />
      {([["A", "♠", -18, "#22160F"], ["K", "♥", -4, "#C8102E"], ["Q", "♦", 10, "#C8102E"], ["J", "♣", 24, "#22160F"]] as const).map(([r, s, rot, col], i) => (
        <g key={i} transform={`rotate(${rot} 226 190)`}>
          <rect x="204" y="70" width="44" height="62" rx="6" fill="#fff" {...line} strokeWidth={2.5} />
          <text x="211" y="88" fontSize="14" fontWeight="900" fill={col}>
            {r}
          </text>
          <text x="226" y="114" textAnchor="middle" fontSize="22" fill={col}>
            {s}
          </text>
        </g>
      ))}
      <D x={18} y={50} w={118} mood="happy" />
      <Sparkles pts={[[160, 30, 4], [300, 28, 4], [302, 176, 3]]} color={C.paper} />
    </>
  ),

  uno: (
    <>
      <rect width="320" height="200" fill={C.rose} />
      <Sparkles pts={[[24, 26, 5], [300, 30, 5], [170, 16, 4], [296, 176, 4]]} color={C.paper} />
      {/* الكومة */}
      <g {...line} strokeWidth={3}>
        <rect x="150" y="70" width="52" height="76" rx="8" fill={INK} transform="rotate(-8 176 108)" />
        <rect x="156" y="66" width="52" height="76" rx="8" fill={INK} transform="rotate(4 182 104)" />
        <text x="182" y="112" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="15" fill={C.saffron} stroke="none" transform="rotate(4 182 104)">
          أونو
        </text>
      </g>
      {/* أوراق مفرودة */}
      {([["#D62839", -24, "٧"], ["#F5B70A", -8, "+٢"], ["#3FA34D", 8, "⇄"], ["#2B6CB0", 24, "٣"]] as const).map(([fill, rot, t], i) => (
        <g key={i} transform={`rotate(${rot} 262 190)`}>
          <rect x="238" y="62" width="48" height="70" rx="8" fill={fill} {...line} strokeWidth={3} />
          <rect x="243" y="67" width="38" height="60" rx="6" fill="none" stroke={C.paper} strokeWidth="2" strokeDasharray="4 3" />
          <text x="262" y="106" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={C.paper} stroke={INK} strokeWidth="3" paintOrder="stroke">
            {t}
          </text>
        </g>
      ))}
      <D x={20} y={48} w={120} mood="happy" />
    </>
  ),

  codenames: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      <rect y="170" width="320" height="30" fill="#E3CFAF" />
      {/* بطاقات الكلمات */}
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => {
          const k = r * 3 + c;
          const fill = [C.paper, C.saffron, C.paper, C.mint, C.paper, "#E2D3B8", C.paper, C.saffron, INK][k];
          return (
            <g key={k} transform={`rotate(${(k % 3) - 1} ${190 + c * 40} ${50 + r * 40})`}>
              <rect x={172 + c * 42} y={22 + r * 46} width="38" height="38" rx="7" fill={fill} {...line} strokeWidth={3} />
              {fill === C.paper && <rect x={179 + c * 42} y={38 + r * 46} width="24" height="6" rx="3" fill="#D9C4A0" />}
              {fill === INK && (
                <text x={191 + c * 42} y={49 + r * 46} textAnchor="middle" fontSize="18">
                  💀
                </text>
              )}
            </g>
          );
        }),
      )}
      <D x={24} y={46} w={124} mood="think">
        <Sunglasses />
      </D>
      <g transform="rotate(-12 150 120)" {...line} strokeWidth={3}>
        <rect x="134" y="98" width="34" height="44" rx="6" fill={C.saffron} />
        <text x="151" y="128" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={INK} stroke="none">
          ؟
        </text>
      </g>
    </>
  ),
  hive: (
    <>
      <rect width="320" height="200" fill="#FFE7B8" />
      <rect y="172" width="320" height="28" fill="#F4C978" />
      <Hex x={214} y={42} fill={C.saffron} letter="أ" />
      <Hex x={252} y={42} fill={C.paper} letter="ب" />
      <Hex x={290} y={42} fill={C.mint} letter="ت" />
      <Hex x={195} y={75} fill={C.paper} letter="ج" />
      <Hex x={233} y={75} fill={C.saffron} letter="ح" />
      <Hex x={271} y={75} fill={C.paper} letter="د" />
      <Hex x={214} y={108} fill={C.mint} letter="ر" />
      <Hex x={252} y={108} fill={C.saffron} letter="س" />
      <Hex x={290} y={108} fill={C.paper} letter="ع" />
      <Hex x={233} y={141} fill={C.paper} letter="م" />
      <Hex x={271} y={141} fill={C.saffron} letter="ن" />
      {/* نحلة */}
      <g transform="translate(150 42)" {...line} strokeWidth={2.5}>
        <ellipse cx="-6" cy="-12" rx="10" ry="7" fill="#fff" fillOpacity="0.85" />
        <ellipse cx="8" cy="-12" rx="10" ry="7" fill="#fff" fillOpacity="0.85" />
        <ellipse cx="0" cy="0" rx="16" ry="11" fill={C.saffron} />
        <path d="M-5 -10 L-5 10 M5 -10 L5 10" strokeWidth="4" />
        <circle cx="14" cy="-2" r="2" fill={INK} stroke="none" />
      </g>
      <path d="M120 60 Q130 40 140 52" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="4 5" />
      <D x={24} y={44} w={124} mood="wow" />
    </>
  ),
  mafia: (
    <>
      <rect width="320" height="200" fill="#1c1230" />
      <path d="M262 26 A24 24 0 1 0 286 64 A18 18 0 1 1 262 26 Z" fill={C.saffron} />
      <Sparkles pts={[[30, 30, 5], [120, 20, 4], [200, 50, 4], [300, 110, 3], [90, 80, 3]]} color={C.paper} />
      <rect y="176" width="320" height="24" fill="#120b22" />
      {/* قناعين */}
      <g transform="translate(230 120) rotate(10)" {...line} strokeWidth={3}>
        <path d="M-26 -22 Q0 -34 26 -22 Q28 12 0 26 Q-28 12 -26 -22 Z" fill={C.paper} />
        <path d="M-15 -8 Q-9 -14 -3 -8 M3 -8 Q9 -14 15 -8" fill="none" />
        <path d="M-10 8 Q0 16 10 8" fill="none" />
      </g>
      <g transform="translate(274 132) rotate(-14)" {...line} strokeWidth={3}>
        <path d="M-24 -20 Q0 -32 24 -20 Q26 12 0 24 Q-26 12 -24 -20 Z" fill={C.shemagh} />
        <path d="M-14 -6 Q-8 -1 -2 -6 M2 -6 Q8 -1 14 -6" fill="none" />
        <path d="M-9 13 Q0 5 9 13" fill="none" />
      </g>
      <D x={34} y={46} w={124} mood="think">
        <Fedora />
      </D>
    </>
  ),

  /* فئات الأسئلة */
  draw: (
    <>
      <rect width="320" height="200" fill={C.paper} />
      <Sparkles pts={[[24, 28, 5], [300, 26, 4], [150, 16, 3]]} color={C.paper} />
      <rect y="176" width="320" height="24" fill={C.sand} />
      {/* حامل اللوحة */}
      <g {...line}>
        <path d="M176 184 L196 60 M276 184 L256 60 M226 60 L226 188" strokeWidth="6" stroke="#8C5A32" />
        <path d="M176 184 L196 60 M276 184 L256 60 M226 60 L226 188" />
        <rect x="166" y="40" width="120" height="96" rx="8" fill={C.paper} />
        {/* رسمة جمل بسيطة */}
        <path d="M188 112 Q196 86 210 98 Q220 76 232 96 Q240 84 252 92 L262 78 L268 84 L258 100 L254 112" fill="none" stroke={C.goldDark} strokeWidth="4" />
        <path d="M200 112 L198 126 M214 112 L214 126 M236 112 L238 126 M250 112 L250 126" stroke={C.goldDark} strokeWidth="3.5" />
        <circle cx="270" cy="56" r="9" fill={C.saffron} stroke={C.saffron} />
        <path d="M166 142 L286 142" strokeWidth="6" stroke="#8C5A32" />
      </g>
      {/* لوحة ألوان */}
      <g {...line} strokeWidth={3}>
        <path d="M18 168 Q14 136 50 132 Q86 130 88 152 Q90 166 72 164 Q60 162 62 176 Q62 188 44 188 Q22 188 18 168 Z" fill="#E8C9A0" />
        <circle cx="38" cy="150" r="6" fill={C.shemagh} />
        <circle cx="56" cy="144" r="6" fill={C.saffron} />
        <circle cx="74" cy="150" r="6" fill={C.cardamom} />
        <circle cx="34" cy="170" r="6" fill="#2D7FD3" />
      </g>
      <D x={70} y={44} w={112} mood="happy">
        {/* فرشاة بيد دلّول */}
        <g {...line} strokeWidth={4}>
          <path d="M196 120 L232 62" stroke="#8C5A32" strokeWidth="8" />
          <path d="M228 66 L238 50 Q244 44 240 58 Z" fill={C.shemagh} />
        </g>
      </D>
    </>
  ),
  whois: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <Sparkles pts={[[30, 26, 5], [290, 40, 4], [250, 18, 3]]} color={C.saffron} />
      {/* فناجيل الجمعة */}
      <Finjan x={34} y={182} />
      <Finjan x={78} y={182} />
      <Finjan x={242} y={182} />
      <Finjan x={286} y={182} />
      {/* تاج فوق فنجان */}
      <g {...line} strokeWidth={3}>
        <path d="M262 132 L268 114 L278 126 L286 108 L294 126 L304 114 L310 132 Z" fill={C.saffron} />
      </g>
      {/* أسهم الأصوات */}
      <g {...line} strokeWidth={3.5} fill="none">
        <path d="M60 140 Q150 92 266 140" strokeDasharray="2 10" />
        <path d="M100 150 Q180 120 270 150" strokeDasharray="2 10" />
        <path d="M258 132 L268 140 L256 146" />
      </g>
      <D x={104} y={20} w={112} mood="wow" />
      <text x="160" y="190" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={C.shemagh}>
        مين فينا؟
      </text>
    </>
  ),
  guess: (
    <>
      <rect width="320" height="200" fill={C.saffron} />
      <Sparkles pts={[[22, 24, 4], [298, 22, 5], [170, 14, 3]]} color={C.paper} />
      {/* لوحة فيها سؤال برقم */}
      <g {...line} strokeWidth={3.5}>
        <rect x="160" y="22" width="140" height="78" rx="14" fill={C.paper} transform="rotate(-3 230 61)" />
      </g>
      <g transform="rotate(-3 230 61)" fontFamily="QDots, QNums, Lalezar" textAnchor="middle" fill={INK}>
        <text x="230" y="58" fontSize="34">؟ ١٢٣</text>
        <text x="230" y="86" fontSize="15" fill={C.shemagh}>كم تتوقع؟</text>
      </g>
      {/* خط أرقام وتخمينات */}
      <g {...line} strokeWidth={3}>
        <path d="M150 150 L306 150" fill="none" />
        <path d="M170 142 L170 158 M210 142 L210 158 M250 142 L250 158 M290 142 L290 158" fill="none" />
      </g>
      <g {...line} strokeWidth={2.5}>
        <circle cx="186" cy="128" r="10" fill={C.mint} />
        <circle cx="264" cy="124" r="10" fill={C.rose} />
      </g>
      <text x="236" y="144" textAnchor="middle" fontSize="26">⭐</text>
      <D x={16} y={34} w={124} mood="think" />
      <text x="80" y="192" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="24" fill={C.shemagh}>
        خمّنها
      </text>
    </>
  ),
  geo: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      <Sparkles pts={[[26, 22, 4], [300, 28, 5], [160, 12, 3]]} color={C.saffron} />
      {/* صورة معلّقة: برج وشمس */}
      <g {...line} strokeWidth={3.5}>
        <rect x="176" y="20" width="118" height="86" rx="8" fill="#8fd0ea" transform="rotate(4 235 63)" />
      </g>
      <g transform="rotate(4 235 63)">
        <circle cx="270" cy="40" r="9" fill={C.saffron} />
        <path d="M184 98 L292 98 L292 104 L184 104 Z" fill="#e7c98f" />
        <path d="M226 98 Q232 52 240 46 Q248 52 254 98 Z" fill="#9fb5c9" stroke={INK} strokeWidth="2.5" />
        <path d="M234 64 Q240 56 246 64" fill="none" stroke={INK} strokeWidth="2.5" />
      </g>
      {/* خريطة مطوية ودبوس */}
      <g {...line} strokeWidth={3.5}>
        <path d="M150 122 L200 110 L250 124 L300 112 L300 186 L250 196 L200 184 L150 196 Z" fill={C.paper} />
        <path d="M200 110 L200 184 M250 124 L250 196" fill="none" />
      </g>
      <path d="M168 170 Q190 140 214 160 T262 150" fill="none" stroke={C.saffron} strokeWidth="5" strokeDasharray="2 9" strokeLinecap="round" />
      <g {...line} strokeWidth={3}>
        <path d="M262 168 C258 158 248 152 248 142 A14 14 0 1 1 276 142 C276 152 266 158 262 168 Z" fill={C.shemagh} />
        <circle cx="262" cy="141" r="5" fill={C.paper} />
      </g>
      <D x={18} y={30} w={124} mood="wow" />
      <text x="80" y="192" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={C.shemagh}>
        وين الصورة؟
      </text>
    </>
  ),
  color: (
    <>
      <rect width="320" height="200" fill={C.paper} />
      <Sparkles pts={[[22, 22, 4], [300, 24, 5], [150, 12, 3]]} color={C.saffron} />
      {/* تلفزيون فيه لون */}
      <g {...line} strokeWidth={4}>
        <rect x="168" y="22" width="134" height="88" rx="10" fill="#2F9C95" />
      </g>
      <rect x="182" y="34" width="26" height="8" rx="4" fill={C.paper} opacity="0.45" />
      {/* جوال فيه شريط الألوان والمربع */}
      <g {...line} strokeWidth={3.5}>
        <rect x="214" y="96" width="62" height="98" rx="10" fill={C.paper} />
      </g>
      <defs>
        <linearGradient id="hueBar" x1="0" x2="1" y1="0" y2="0">
          {["#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff", "#ff0000"].map((c, i) => (
            <stop key={i} offset={i / 6} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id="shadeBox" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#2F9C95" />
          <stop offset="1" stopColor="#0d2a28" />
        </linearGradient>
      </defs>
      <rect x="222" y="106" width="46" height="46" rx="5" fill="url(#shadeBox)" stroke={INK} strokeWidth="2.5" />
      <rect x="222" y="160" width="46" height="10" rx="5" fill="url(#hueBar)" stroke={INK} strokeWidth="2.5" />
      <circle cx="248" cy="165" r="6" fill={C.paper} stroke={INK} strokeWidth="2.5" />
      <path d="M232 180 L258 180" stroke={C.cardamom} strokeWidth="6" strokeLinecap="round" />
      <D x={22} y={38} w={124} mood="think" />
      <text x="84" y="192" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={C.shemagh}>
        تذكّر اللون
      </text>
    </>
  ),
  emoji: (
    <>
      <rect width="320" height="200" fill={C.rose} />
      <Sparkles pts={[[24, 24, 4], [300, 26, 5], [168, 14, 3]]} color={C.paper} />
      {/* فقاعة كلام فيها إيموجي */}
      <g {...line} strokeWidth={3.5}>
        <path d="M150 30 H300 Q310 30 310 40 V108 Q310 118 300 118 H196 L176 138 L180 118 H150 Q140 118 140 108 V40 Q140 30 150 30 Z" fill={C.paper} />
      </g>
      <text x="225" y="88" textAnchor="middle" fontSize="38">
        🦁👑
      </text>
      {/* جوال يكتب */}
      <g {...line} strokeWidth={3.5}>
        <rect x="228" y="128" width="62" height="66" rx="10" fill={C.paper} />
        <rect x="236" y="140" width="46" height="14" rx="5" fill="#fff" />
      </g>
      <text x="259" y="151" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="9.5" fill={C.coffee}>
        الأسد الملك
      </text>
      <path d="M242 172 L276 172" stroke={C.cardamom} strokeWidth="8" strokeLinecap="round" />
      <D x={20} y={44} w={122} mood="wow" />
      <text x="82" y="192" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="24" fill={C.shemagh}>
        إيموجي
      </text>
    </>
  ),
  letters: (
    <>
      <rect width="320" height="200" fill={C.saffron} />
      <Sparkles pts={[[24, 22, 4], [300, 24, 5], [170, 12, 3]]} color={C.paper} />
      {/* ورقة فيها خانات */}
      <g {...line} strokeWidth={3.5}>
        <rect x="156" y="24" width="146" height="164" rx="10" fill={C.paper} />
        <circle cx="229" cy="54" r="22" fill={C.shemagh} />
      </g>
      <text x="229" y="66" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="32" fill={C.paper}>
        م
      </text>
      {["محمد", "ماعز", "مفتاح"].map((w, i) => (
        <g key={w}>
          <text x="244" y={104 + i * 28} textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="18" fill={C.coffee}>
            {w}
          </text>
          <path d={`M170 ${110 + i * 28} H292`} stroke={INK} strokeWidth="2" opacity="0.25" />
          <text x="176" y={104 + i * 28} fontSize="14">
            ✅
          </text>
        </g>
      ))}
      <D x={18} y={44} w={122} mood="happy" />
    </>
  ),
  wave: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      <Sparkles pts={[[24, 22, 4], [300, 24, 5], [170, 12, 3]]} color={C.saffron} />
      {/* نص دائرة المقياس */}
      <g {...line} strokeWidth={3.5}>
        <path d="M150 150 A85 85 0 0 1 320 150 Z" fill={C.paper} />
      </g>
      <path d="M235 150 L196 82 A85 85 0 0 1 222 66 Z" fill={C.saffron} />
      <path d="M235 150 L209 72 A85 85 0 0 1 222 66 Z" fill={C.cardamom} />
      <g {...line} strokeWidth={4}>
        <path d="M235 150 L270 84" />
        <circle cx="235" cy="150" r="9" fill={C.shemagh} />
      </g>
      <text x="178" y="178" textAnchor="middle" fontSize="22">🥶</text>
      <text x="296" y="178" textAnchor="middle" fontSize="22">🥵</text>
      <D x={18} y={44} w={122} mood="think" />
    </>
  ),
  funny: (
    <>
      <rect width="320" height="200" fill={C.rose} />
      <Sparkles pts={[[24, 22, 4], [300, 24, 5], [170, 12, 3]]} color={C.paper} />
      {/* فقاعتين كلام وضحك */}
      <g {...line} strokeWidth={3.5}>
        <path d="M160 24 H296 Q306 24 306 34 V78 Q306 88 296 88 H200 L184 102 L186 88 H160 Q150 88 150 78 V34 Q150 24 160 24 Z" fill={C.paper} />
        <path d="M176 112 H300 Q310 112 310 122 V160 Q310 170 300 170 H286 L290 186 L270 170 H176 Q166 170 166 160 V122 Q166 112 176 112 Z" fill={C.saffron} />
      </g>
      <text x="228" y="66" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={C.coffee}>
        هههههه
      </text>
      <text x="238" y="152" textAnchor="middle" fontSize="30">
        😂👍
      </text>
      <D x={18} y={44} w={122} mood="happy" />
    </>
  ),
  password: (
    <>
      <rect width="320" height="200" fill={C.saffron} />
      {/* ظرف سري ومفتاح */}
      <g {...line} strokeWidth={3.5}>
        <rect x="186" y="54" width="112" height="76" rx="8" fill={C.paper} />
        <path d="M186 58 L242 100 L298 58" fill="none" />
        <circle cx="242" cy="104" r="12" fill={C.shemagh} />
      </g>
      <text x="242" y="110" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff">
        ؟
      </text>
      <g transform="translate(230 160) rotate(-20)" {...line} strokeWidth={3}>
        <circle r="12" fill={C.gold} />
        <circle r="4" fill={C.saffron} />
        <path d="M12 0 L46 0 M34 0 L34 9 M42 0 L42 7" />
      </g>
      <D x={30} y={46} w={124} mood="think" />
      <Sparkles pts={[[176, 34, 4], [306, 30, 3], [300, 150, 3]]} color="#fff" />
    </>
  ),
  trap: (
    <>
      <rect width="320" height="200" fill={C.sky} />
      <rect y="160" width="320" height="40" fill={C.sand} />
      {/* فخ: صندوق مقلوب مسنود بعصا، وتحته ورقة جواب */}
      <g {...line} strokeWidth={3.5}>
        <path d="M188 64 L292 50 L300 104 L196 118 Z" fill={C.cardamom} />
        <path d="M196 118 L300 104" stroke={C.goldDark} strokeWidth={5} />
        <path d="M206 116 L222 166" strokeWidth={5} />
        <path d="M222 166 Q250 150 286 168" fill="none" strokeDasharray="6 6" strokeWidth={2.5} />
        <rect x="236" y="140" width="50" height="30" rx="6" fill="#fff" transform="rotate(-6 260 155)" />
      </g>
      <text x="262" y="163" textAnchor="middle" fontSize="18" fontWeight="900" fill={INK} transform="rotate(-6 260 155)">
        ؟
      </text>
      <D x={30} y={44} w={124} mood="happy" />
      <Sparkles pts={[[180, 30, 4], [300, 24, 3]]} color="#fff" />
    </>
  ),
  lies: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <Sparkles pts={[[24, 22, 4], [300, 24, 5], [170, 12, 3]]} color={C.paper} />
      {/* ثلاث بطاقات: وحدة صح */}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`rotate(${(i - 1) * 6} ${200 + i * 36} 100)`}>
          <rect x={160 + i * 36} y={40 + i * 8} width="80" height="104" rx="10" fill={i === 1 ? C.saffron : C.paper} stroke={INK} strokeWidth="3.5" />
          <text x={200 + i * 36} y={104 + i * 8} textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="34" fill={i === 1 ? C.cardamom : C.shemagh}>
            {i === 1 ? "✓" : "؟"}
          </text>
        </g>
      ))}
      <text x="250" y="186" textAnchor="middle" fontSize="30">
        🤥
      </text>
      <D x={18} y={44} w={122} mood="think" />
    </>
  ),
  proverb: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      <Sparkles pts={[[24, 24, 4], [300, 30, 5], [160, 14, 3]]} color={C.saffron} />
      {/* لفافة فيها نص مثل */}
      <g {...line} strokeWidth={3.5}>
        <rect x="150" y="34" width="150" height="96" rx="6" fill={C.paper} />
        <rect x="140" y="26" width="18" height="112" rx="9" fill="#C98F2A" />
        <rect x="292" y="26" width="18" height="112" rx="9" fill="#C98F2A" />
      </g>
      <text x="225" y="72" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={C.coffee}>
        الصبر مفتاح
      </text>
      <text x="236" y="108" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="30" fill={C.shemagh}>
        …؟
      </text>
      {/* جرس أحمر */}
      <g {...line} strokeWidth={3.5}>
        <ellipse cx="240" cy="178" rx="44" ry="12" fill="#9E1A28" />
        <path d="M200 176 Q200 146 240 144 Q280 146 280 176 Z" fill={C.shemagh} />
        <ellipse cx="226" cy="156" rx="8" ry="4" fill={C.paper} stroke="none" opacity="0.6" />
      </g>
      <D x={18} y={50} w={118} mood="wow">
        <Ghutra />
      </D>
    </>
  ),
  videogames: (
    <>
      <rect width="320" height="200" fill="#2B2350" />
      <Sparkles pts={[[24, 24, 4], [300, 30, 5], [150, 14, 3], [270, 90, 3]]} color={C.saffron} />
      {/* شاشة فيها بكسلات */}
      <g {...line} strokeWidth={4}>
        <rect x="170" y="26" width="132" height="92" rx="10" fill="#1B1638" stroke={C.paper} />
      </g>
      <g fill={C.saffron}>
        {[[190, 92], [202, 92], [214, 92], [226, 80], [238, 80], [250, 68], [262, 68], [274, 56]].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="10" height="10" />
        ))}
      </g>
      <rect x="276" y="40" width="12" height="12" fill={C.shemagh} />
      {/* يد تحكم */}
      <g {...line} strokeWidth={3.5}>
        <path d="M168 150 Q168 130 196 130 L276 130 Q304 130 304 150 L298 176 Q294 190 280 186 L262 172 L210 172 L192 186 Q178 190 174 176 Z" fill={C.paper} />
        <path d="M200 146 L200 160 M193 153 L207 153" />
        <circle cx="268" cy="146" r="5" fill={C.shemagh} />
        <circle cx="282" cy="156" r="5" fill={C.cardamom} />
      </g>
      <D x={22} y={50} w={118} mood="wow">
        <Sunglasses />
      </D>
    </>
  ),
  "gulf-tv": (
    <>
      <rect width="320" height="200" fill="#3A1F2E" />
      <Sparkles pts={[[30, 24, 4], [294, 22, 5], [150, 12, 3]]} color={C.saffron} />
      {/* ستارة وتلفزيون قديم */}
      <path d="M0 0 L60 0 Q40 60 50 200 L0 200 Z" fill={C.shemagh} opacity="0.85" />
      <path d="M320 0 L262 0 Q282 60 272 200 L320 200 Z" fill={C.shemagh} opacity="0.85" />
      <g {...line} strokeWidth={4}>
        <path d="M200 40 L184 20 M220 40 L238 18" />
        <rect x="160" y="40" width="104" height="82" rx="14" fill="#8C5A32" />
        <rect x="172" y="52" width="66" height="58" rx="8" fill={C.sky} />
        <circle cx="250" cy="62" r="5" fill={C.saffron} />
        <circle cx="250" cy="80" r="5" fill={C.saffron} />
        <path d="M176 122 L170 136 M248 122 L254 136" />
      </g>
      <text x="205" y="88" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="20" fill={C.coffee}>
        مشهد ١
      </text>
      {/* كلاكيت */}
      <g transform="translate(230 150) rotate(-8)" {...line} strokeWidth={3}>
        <rect x="-28" y="-4" width="56" height="34" rx="3" fill={C.coffee} />
        <path d="M-28 -4 L-24 -20 L32 -12 L28 -4 Z" fill={C.paper} />
        <path d="M-14 -18 L-18 -6 M2 -16 L-2 -5 M18 -14 L14 -4" stroke={C.coffee} />
      </g>
      <D x={60} y={58} w={108} mood="happy">
        <Ghutra />
      </D>
    </>
  ),
  marvel: (
    <>
      <rect width="320" height="200" fill={C.sky} />
      {/* انفجار كوميكس */}
      <g {...line} strokeWidth={4}>
        <path d="M232 22 L246 48 L276 34 L268 64 L300 72 L272 88 L292 114 L260 110 L256 140 L234 118 L212 138 L208 108 L178 112 L196 88 L172 70 L204 64 L198 34 L224 48 Z" fill={C.saffron} />
      </g>
      <text x="236" y="94" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="30" fill={C.shemagh}>
        بوم!
      </text>
      {/* رداء خلف دلّول */}
      <path d="M58 92 Q20 150 34 190 L170 190 Q176 140 150 92 Z" fill={C.shemagh} {...line} strokeWidth={4} />
      <D x={44} y={36} w={124} mood="wow">
        {/* قناع */}
        <g {...line} strokeWidth={4}>
          <path d="M62 128 Q110 108 158 128 L154 150 Q132 140 110 150 Q88 140 66 150 Z" fill="#2D7FD3" />
        </g>
      </D>
      <g {...line} strokeWidth={3} fill={C.paper}>
        <path d="M150 170 L166 164 L162 178 Z" />
      </g>
      <Sparkles pts={[[30, 26, 5], [140, 22, 4], [300, 160, 4]]} color="#fff" />
    </>
  ),
  "saudi-places": (
    <>
      <rect width="320" height="200" fill="#FFE3B3" />
      <circle cx="270" cy="44" r="22" fill={C.saffron} />
      {/* خط أبراج ومدينة */}
      <g {...line} strokeWidth={3.5}>
        <path d="M178 176 L178 86 Q178 50 196 40 Q214 50 214 86 L214 176" fill={C.paper} />
        <path d="M186 70 Q196 56 206 70 Z" fill={C.sky} />
        <rect x="222" y="104" width="34" height="72" fill={C.sand} />
        <rect x="262" y="124" width="40" height="52" fill={C.paper} />
        <rect x="140" y="120" width="32" height="56" fill={C.sand} />
        <path d="M228 116 L250 116 M228 132 L250 132 M228 148 L250 148" strokeWidth={2.5} />
      </g>
      <Palm x={110} y={176} s={0.9} />
      <rect y="174" width="320" height="26" fill="#E9C27D" />
      <D x={14} y={58} w={110} mood="happy">
        <Ghutra />
      </D>
    </>
  ),
  "saudi-league": (
    <>
      <rect width="320" height="200" fill={C.sky} />
      <rect y="132" width="320" height="68" fill="#3FA34D" />
      <path d="M0 150 L320 150 M0 172 L320 172" stroke="#5DBB63" strokeWidth="9" />
      {/* كأس */}
      <g {...line} strokeWidth={4}>
        <path d="M210 40 L280 40 Q282 96 245 108 Q208 96 210 40 Z" fill={C.saffron} />
        <path d="M210 52 Q186 54 192 74 Q198 90 214 86 M280 52 Q304 54 298 74 Q292 90 276 86" fill="none" />
        <path d="M245 108 L245 128 M224 140 L266 140 L260 128 L230 128 Z" fill={C.goldDark} />
      </g>
      <text x="245" y="82" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={C.coffee}>
        ١
      </text>
      <Sparkles pts={[[200, 26, 5], [292, 28, 5], [250, 16, 3]]} color="#fff" />
      <D x={44} y={34} w={124} mood="wow">
        <Ghutra />
      </D>
      <g transform="translate(176 166)" {...line} strokeWidth={3}>
        <circle r="15" fill="#fff" />
        <path d="M0 -6 L6 -2 L4 5 L-4 5 L-6 -2 Z" fill={INK} />
      </g>
    </>
  ),
  flags: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      {/* أعلام ملونة على سارية */}
      <g {...line} strokeWidth={3.5}>
        <path d="M190 190 L190 24" strokeWidth={5} />
        <path d="M190 28 Q226 18 262 30 L262 62 Q226 50 190 60 Z" fill={C.shemagh} />
        <path d="M190 66 Q226 56 262 68 L262 100 Q226 88 190 98 Z" fill="#2D7FD3" />
        <path d="M190 104 Q226 94 262 106 L262 138 Q226 126 190 136 Z" fill={C.saffron} />
        <circle cx="226" cy="44" r="7" fill="#fff" />
      </g>
      {/* كرة أرضية */}
      <g transform="translate(286 164)" {...line} strokeWidth={3}>
        <circle r="22" fill={C.sky} />
        <path d="M-12 -14 Q-2 -8 -8 2 Q2 8 -2 18 M6 -18 Q14 -6 20 -8" fill="none" stroke={C.cardamom} strokeWidth={5} />
      </g>
      <D x={30} y={48} w={124} mood="happy" />
      <Sparkles pts={[[30, 24, 4], [150, 20, 5], [300, 24, 3]]} color="#fff" />
    </>
  ),
  tech: (
    <>
      <rect width="320" height="200" fill="#E6EEF8" />
      {/* لابتوب */}
      <g {...line} strokeWidth={4}>
        <rect x="170" y="44" width="124" height="82" rx="8" fill={C.coffee} />
        <rect x="180" y="54" width="104" height="62" rx="4" fill="#1B1638" />
        <path d="M158 126 L306 126 L296 142 L168 142 Z" fill={C.sand} />
      </g>
      <g strokeLinecap="round" strokeWidth={5}>
        <path d="M190 68 L222 68" stroke={C.mint} />
        <path d="M200 82 L250 82" stroke={C.saffron} />
        <path d="M200 96 L236 96" stroke={C.sky} />
        <path d="M190 106 L214 106" stroke={C.mint} />
      </g>
      <text x="262" y="106" textAnchor="middle" direction="ltr" fontFamily="monospace" fontWeight="700" fontSize="14" fill={C.shemagh}>
        {"</>"}
      </text>
      {/* جوال */}
      <g {...line} strokeWidth={3.5}>
        <rect x="128" y="120" width="34" height="58" rx="7" fill={C.paper} />
        <rect x="134" y="128" width="22" height="38" rx="2" fill={C.sky} />
      </g>
      <D x={18} y={50} w={114} mood="think">
        <ReadingGlasses />
      </D>
      <Sparkles pts={[[30, 26, 4], [150, 30, 5], [300, 20, 3]]} color={C.saffron} />
    </>
  ),
  puzzles: (
    <>
      <rect width="320" height="200" fill={C.rose} />
      {/* قطع بازل */}
      <g {...line} strokeWidth={3.5}>
        <path d="M190 40 L230 40 Q230 26 242 26 Q254 26 254 40 L294 40 L294 80 Q308 80 308 92 Q308 104 294 104 L294 144 L190 144 L190 104 Q204 104 204 92 Q204 80 190 80 Z" fill={C.saffron} />
        <path d="M242 40 L242 144 M190 92 L294 92" strokeWidth={2.5} opacity="0.5" />
      </g>
      <text x="216" y="76" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="30" fill={C.coffee}>
        ؟
      </text>
      <text x="268" y="130" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="30" fill={C.shemagh}>
        ٣
      </text>
      {/* قطعة طايرة */}
      <g transform="translate(150 160) rotate(-18)" {...line} strokeWidth={3}>
        <path d="M-18 -18 L18 -18 L18 -4 Q28 -4 28 4 Q28 12 18 12 L18 18 L-18 18 Z" fill={C.mint} />
      </g>
      <D x={22} y={48} w={118} mood="think">
        <DetectiveHat />
      </D>
      <Sparkles pts={[[30, 24, 4], [160, 30, 5], [300, 170, 4]]} color="#fff" />
    </>
  ),
  health: (
    <>
      <rect width="320" height="200" fill="#E8F6EE" />
      {/* قلب ونبض */}
      <g {...line} strokeWidth={4}>
        <path d="M244 130 Q190 96 196 66 Q202 42 226 46 Q240 50 244 64 Q248 50 262 46 Q286 42 292 66 Q298 96 244 130 Z" fill={C.shemagh} />
      </g>
      <path d="M150 160 L188 160 L198 140 L210 180 L222 150 L232 160 L306 160" fill="none" {...line} stroke={C.cardamom} strokeWidth={4} />
      <ellipse cx="228" cy="64" rx="8" ry="5" fill="#fff" opacity="0.6" />
      {/* سماعة طبيب */}
      <g {...line} strokeWidth={4} fill="none">
        <path d="M120 70 Q110 120 140 130 Q170 120 160 70" />
        <path d="M140 130 L140 150" />
      </g>
      <circle cx="140" cy="158" r="9" fill={C.sky} {...line} strokeWidth={3.5} />
      <D x={20} y={48} w={116} mood="happy">
        <ReadingGlasses />
      </D>
      <Sparkles pts={[[300, 26, 4], [180, 24, 5]]} color={C.saffron} />
    </>
  ),
  geography: (
    <>
      <rect width="320" height="200" fill={C.sky} />
      <rect y="170" width="320" height="30" fill="#BFD9A8" />
      <g {...line}>
        <path d="M70 170 L110 170 M90 150 L90 170" strokeWidth="6" />
        <path d="M44 100 A48 48 0 0 0 136 100" fill="none" stroke={C.goldDark} strokeWidth="6" />
        <circle cx="90" cy="96" r="42" fill="#5BB3E6" />
        <path d="M62 74 Q78 66 86 80 Q80 96 66 92 Q58 84 62 74 Z M96 92 Q114 86 120 102 Q114 122 100 118 Q92 106 96 92 Z M82 112 Q90 116 86 128 Q76 126 78 116 Z" fill={C.cardamom} strokeWidth="3" />
      </g>
      <D x={176} y={52} w={118} mood="wow">
        <SafariHat />
      </D>
    </>
  ),
  capitals: (
    <>
      <rect width="320" height="200" fill="#FFE7B8" />
      <circle cx="56" cy="52" r="26" fill={C.saffron} />
      <g fill="#E4B57A" {...line} strokeWidth={3}>
        <rect x="8" y="110" width="36" height="70" />
        <rect x="190" y="90" width="34" height="90" />
        <path d="M244 180 L244 50 Q262 26 280 50 L280 180 Z" />
        <rect x="286" y="104" width="30" height="76" />
      </g>
      <path d="M252 62 Q262 52 272 62 L272 78 L252 78 Z" fill="#FFE7B8" />
      <g fill={C.paper}>
        {[0, 1, 2].map((i) => (
          <rect key={i} x="16" y={122 + i * 18} width="8" height="8" />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="200" y={102 + i * 18} width="14" height="8" />
        ))}
      </g>
      <rect y="178" width="320" height="22" fill="#B9A17F" />
      <D x={66} y={48} w={124} mood="happy" />
    </>
  ),
  saudi: (
    <>
      <rect width="320" height="200" fill="#FFE2A8" />
      <circle cx="262" cy="46" r="24" fill={C.saffron} />
      <path d="M0 150 Q80 118 160 150 Q240 178 320 140 L320 200 L0 200 Z" fill="#F0C27A" />
      <path d="M0 176 Q100 150 200 178 Q260 192 320 172 L320 200 L0 200 Z" fill="#E3AE5F" />
      <Palm x={262} y={176} s={0.95} />
      <Palm x={34} y={170} s={0.7} />
      <rect x="0" y="0" width="320" height="10" fill={C.cardamom} />
      <D x={96} y={40} w={124} mood="happy">
        <Ghutra />
      </D>
    </>
  ),
  football: (
    <>
      <rect width="320" height="200" fill={C.sky} />
      <rect y="140" width="320" height="60" fill="#5DBB63" />
      <path d="M0 160 L320 160 M0 182 L320 182" stroke="#7ED283" strokeWidth="8" />
      {/* المرمى */}
      <g {...line}>
        <path d="M200 146 L200 44 L312 44 L312 146" fill="none" stroke="#fff" strokeWidth="8" />
        <path d="M200 146 L200 44 L312 44 L312 146" fill="none" />
      </g>
      <g stroke="#fff" strokeWidth="2" opacity="0.8">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M${210 + i * 22} 48 L${210 + i * 22} 144`} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <path key={`h${i}`} d={`M204 ${66 + i * 22} L308 ${66 + i * 22}`} />
        ))}
      </g>
      <D x={50} y={40} w={124} mood="wow" />
      <g transform="translate(172 162)" {...line} strokeWidth={3}>
        <circle r="18" fill="#fff" />
        <path d="M0 -7 L7 -2 L4 6 L-4 6 L-7 -2 Z" fill={INK} />
        <path d="M0 -7 L0 -18 M7 -2 L17 -6 M4 6 L10 15 M-4 6 L-10 15 M-7 -2 L-17 -6" strokeWidth={2.5} />
      </g>
      <path d="M140 150 L120 154 M146 164 L124 170" {...line} opacity="0.4" />
    </>
  ),
  "islamic-history": (
    <>
      <rect width="320" height="200" fill="#1F2E4A" />
      <path d="M48 28 A20 20 0 1 0 68 56 A15 15 0 1 1 48 28 Z" fill={C.saffron} />
      <Sparkles pts={[[110, 24, 4], [150, 50, 3], [20, 80, 3]]} color={C.paper} />
      <g fill="#2E4370" {...line} strokeWidth={3}>
        <rect x="204" y="40" width="20" height="140" />
        <path d="M200 44 L214 14 L228 44 Z" />
        <path d="M228 180 L228 116 Q262 60 296 116 L296 180 Z" />
        <rect x="290" y="70" width="14" height="110" />
      </g>
      <path d="M262 70 L262 58" {...line} stroke={C.saffron} />
      <rect y="178" width="320" height="22" fill="#2A2030" />
      {/* فانوس */}
      <g transform="translate(160 0)" {...line} strokeWidth={3}>
        <path d="M0 0 L0 30" />
        <path d="M-12 30 L12 30 L16 40 L-16 40 Z" fill={C.goldDark} />
        <path d="M-14 40 L14 40 L10 76 L-10 76 Z" fill={C.saffron} />
        <path d="M-12 76 L12 76 L8 84 L-8 84 Z" fill={C.goldDark} />
      </g>
      <D x={40} y={52} w={118} mood="think">
        <ReadingGlasses />
      </D>
    </>
  ),
  science: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <rect y="166" width="320" height="34" fill="#A9D5AC" />
      {/* دورق */}
      <g {...line}>
        <path d="M228 60 L228 100 L196 160 Q190 172 204 172 L276 172 Q290 172 284 160 L252 100 L252 60 Z" fill="#E6F6FF" />
        <path d="M216 134 L264 134 L280 162 Q284 170 274 170 L206 170 Q196 170 200 162 Z" fill="#8BE06B" strokeWidth="0" />
        <path d="M222 60 L258 60" strokeWidth="6" />
      </g>
      <g fill="#8BE06B" {...line} strokeWidth={3}>
        <circle cx="236" cy="44" r="7" />
        <circle cx="250" cy="26" r="9" />
        <circle cx="232" cy="14" r="5" />
      </g>
      {/* ذرة */}
      <g transform="translate(40 50)" fill="none" stroke={C.shemagh} strokeWidth="3">
        <ellipse rx="26" ry="10" />
        <ellipse rx="26" ry="10" transform="rotate(60)" />
        <ellipse rx="26" ry="10" transform="rotate(-60)" />
        <circle r="5" fill={C.shemagh} />
      </g>
      <D x={70} y={44} w={124} mood="wow">
        <Goggles />
      </D>
    </>
  ),
  food: (
    <>
      <rect width="320" height="200" fill={C.rose} />
      <D x={110} y={-4} w={100} mood="happy" />
      {/* صحن كبسة */}
      <g {...line}>
        <ellipse cx="160" cy="166" rx="128" ry="26" fill="#fff" />
        <path d="M58 160 Q70 118 160 112 Q250 118 262 160 Q160 178 58 160 Z" fill="#F4B860" />
        <path d="M120 136 Q138 118 162 128 Q176 138 164 150 Q140 156 122 148 Z" fill="#B8642E" />
        <path d="M162 140 L184 130 Q192 126 194 134 Q192 140 184 140 Z" fill="#F7E7C9" strokeWidth="3" />
      </g>
      <g fill="#7A3E1A">
        <circle cx="90" cy="148" r="3" />
        <circle cx="214" cy="140" r="3" />
        <circle cx="230" cy="152" r="3" />
        <circle cx="104" cy="134" r="3" />
      </g>
      <g fill={C.cardamom}>
        <circle cx="196" cy="146" r="4" />
        <circle cx="80" cy="156" r="4" />
      </g>
      <path d="M88 112 Q82 100 90 90 M234 112 Q228 98 236 88" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
    </>
  ),
  proverbs: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      {/* لفيفة */}
      <g {...line}>
        <path d="M166 34 L294 34 L294 150 L166 150 Z" fill={C.paper} />
        <rect x="156" y="22" width="148" height="18" rx="9" fill="#E3C38F" />
        <rect x="156" y="144" width="148" height="18" rx="9" fill="#E3C38F" />
      </g>
      <text x="278" y="80" textAnchor="end" fontFamily="QDots, QNums, Lalezar" fontSize="38" fill={C.shemagh}>
        «
      </text>
      <text x="186" y="136" fontFamily="QDots, QNums, Lalezar" fontSize="38" fill={C.shemagh}>
        »
      </text>
      <rect x="190" y="74" width="80" height="9" rx="4" fill="#D9C4A0" />
      <rect x="182" y="92" width="96" height="9" rx="4" fill="#D9C4A0" />
      <rect x="206" y="110" width="64" height="9" rx="4" fill="#D9C4A0" />
      <D x={24} y={50} w={118} mood="think">
        <ReadingGlasses />
      </D>
      <Finjan x={140} y={186} s={0.9} />
    </>
  ),
  cars: (
    <>
      <rect width="320" height="200" fill={C.sky} />
      <circle cx="276" cy="40" r="20" fill={C.saffron} />
      <rect y="158" width="320" height="42" fill="#6B6B6B" />
      <path d="M10 180 L50 180 M90 180 L130 180 M170 180 L210 180 M250 180 L290 180" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M0 158 L320 158" stroke="#4E4E4E" strokeWidth="4" />
      {/* دلّول يسوق */}
      <D x={112} y={22} w={110} mood="happy">
        <Sunglasses />
      </D>
      <g {...line}>
        {/* جسم السيارة */}
        <path d="M44 150 L44 124 Q44 112 58 110 L104 104 L130 78 Q138 70 150 70 L156 70 L156 104 L268 108 Q286 110 288 126 L288 150 Q288 158 280 158 L52 158 Q44 158 44 150 Z" fill={C.shemagh} />
        <path d="M120 104 L140 82 L150 82 L150 104 Z" fill="#BFE8FF" />
        <path d="M156 116 L156 152" stroke="#B01F2E" strokeWidth="3" />
        <path d="M278 118 L288 120 L288 130 L278 130 Z" fill={C.saffron} strokeWidth="3" />
        <path d="M44 130 L54 130 L54 140 L44 140 Z" fill="#FF8F6B" strokeWidth="3" />
        <circle cx="92" cy="158" r="20" fill={INK} />
        <circle cx="92" cy="158" r="8" fill="#BDBDBD" />
        <circle cx="240" cy="158" r="20" fill={INK} />
        <circle cx="240" cy="158" r="8" fill="#BDBDBD" />
      </g>
      <path d="M198 92 Q206 84 214 92" fill="none" {...line} />
      <g stroke={INK} strokeWidth="4" strokeLinecap="round" opacity="0.35">
        <path d="M6 118 L30 118 M12 134 L32 134 M2 102 L22 102" />
      </g>
    </>
  ),
  general: (
    <>
      <rect width="320" height="200" fill={C.saffron} />
      <g stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7">
        <path d="M160 20 L160 6 M118 36 L106 26 M202 36 L214 26 M104 72 L90 70 M216 72 L230 70" />
      </g>
      {/* لمبة */}
      <g {...line}>
        <path d="M160 26 Q196 26 196 62 Q196 80 180 92 L180 104 L140 104 L140 92 Q124 80 124 62 Q124 26 160 26 Z" fill={C.paper} />
        <rect x="142" y="104" width="36" height="8" rx="3" fill="#BDBDBD" />
        <rect x="146" y="112" width="28" height="7" rx="3" fill="#BDBDBD" />
        <path d="M150 90 L152 66 L160 76 L168 66 L170 90" fill="none" stroke={C.goldDark} strokeWidth="3" />
      </g>
      <D x={98} y={96} w={88} mood="wow" />
      {/* كتب */}
      <g {...line} strokeWidth={3.5}>
        <rect x="222" y="160" width="84" height="18" rx="3" fill={C.shemagh} />
        <rect x="230" y="142" width="70" height="18" rx="3" fill={C.cardamom} />
        <rect x="226" y="124" width="76" height="18" rx="3" fill="#2F7DD1" />
        <rect x="14" y="160" width="70" height="18" rx="3" fill={C.paper} />
        <rect x="20" y="142" width="58" height="18" rx="3" fill={C.coffee} />
      </g>
      <rect y="178" width="320" height="22" fill="#E8A92A" />
    </>
  ),

  /* منوّع / دلّول يختار */
  mix: (
    <>
      <rect width="320" height="200" fill={C.shemagh} />
      <g opacity="0.25" fill={C.paper}>
        <text x="40" y="70" fontFamily="QDots, QNums, Lalezar" fontSize="44">؟</text>
        <text x="270" y="170" fontFamily="QDots, QNums, Lalezar" fontSize="52">؟</text>
        <text x="250" y="60" fontFamily="QDots, QNums, Lalezar" fontSize="30">؟</text>
      </g>
      <Dice x={236} y={102} s={1.6} r={-14} pips={5} />
      <Dice x={74} y={150} s={1.2} r={18} pips={3} fill={C.saffron} />
      <D x={100} y={44} w={120} mood="wow" />
    </>
  ),

  /* فئات برا السالفة */
  places: (
    <>
      <rect width="320" height="200" fill={C.sky} />
      <path d="M0 150 Q160 120 320 150 L320 200 L0 200 Z" fill="#BFD9A8" />
      <g {...line}>
        <rect x="236" y="40" width="10" height="130" fill="#A8794B" />
        <path d="M200 50 L280 50 L294 62 L280 74 L200 74 Z" fill={C.saffron} />
        <path d="M286 86 L206 86 L192 98 L206 110 L286 110 Z" fill={C.paper} />
        <path d="M200 122 L270 122 L282 132 L270 142 L200 142 Z" fill={C.mint} />
      </g>
      <g transform="translate(56 64)" {...line}>
        <path d="M0 40 Q-26 10 -26 -6 A26 26 0 0 1 26 -6 Q26 10 0 40 Z" fill={C.shemagh} />
        <circle cy="-6" r="10" fill={C.paper} />
      </g>
      <D x={84} y={50} w={116} mood="happy" />
    </>
  ),
  space: (
    <>
      <rect width="320" height="200" fill="#1E2A4A" />
      <Sparkles pts={[[24, 30, 3], [70, 18, 2], [150, 26, 3], [300, 20, 3], [280, 90, 2], [20, 120, 2], [200, 180, 2]]} color="#FFF6E9" />
      {/* زحل */}
      <g transform="translate(240 62)" {...line} strokeWidth={3.5}>
        <circle r="30" fill={C.saffron} />
        <path d="M-30 -6 Q0 4 30 -6" fill="none" stroke={C.goldDark} strokeWidth={4} />
        <ellipse rx="52" ry="12" fill="none" stroke="#F3E6D1" strokeWidth={6} transform="rotate(-14)" />
        <ellipse rx="52" ry="12" fill="none" transform="rotate(-14)" strokeWidth={2} />
      </g>
      {/* القمر */}
      <g {...line} strokeWidth={3}>
        <circle cx="282" cy="160" r="16" fill="#E8E2D6" />
        <circle cx="277" cy="155" r="4" fill="#CFC6B6" strokeWidth={2} />
      </g>
      {/* صاروخ */}
      <g transform="translate(200 150) rotate(35)" {...line} strokeWidth={3}>
        <path d="M0 -28 Q12 -14 10 12 L-10 12 Q-12 -14 0 -28 Z" fill="#fff" />
        <circle cy="-6" r="5" fill={C.sky} />
        <path d="M-10 4 L-18 16 L-10 14 Z M10 4 L18 16 L10 14 Z" fill={C.shemagh} />
        <path d="M-6 14 Q0 30 6 14" fill={C.saffron} />
      </g>
      <D x={36} y={50} w={120} mood="wow" />
    </>
  ),
  /* موسم الرياض: عجلة دوّارة وألعاب نارية */
  "riyadh-season": (
    <>
      <rect width="320" height="200" fill={C.night} />
      <Sparkles pts={[[30, 26, 3], [120, 18, 2], [300, 40, 3], [270, 120, 2], [16, 110, 2]]} color={C.saffron} />
      <g stroke={C.shemagh} strokeWidth="4" strokeLinecap="round">
        <path d="M66 46 L66 30 M66 46 L80 36 M66 46 L52 36 M66 46 L80 56 M66 46 L52 56" />
      </g>
      <g transform="translate(240 92)" {...line} strokeWidth={3.5}>
        <circle r="52" fill="none" stroke={C.saffron} strokeWidth={6} />
        <circle r="52" fill="none" />
        <path d="M0 -52 L0 52 M-52 0 L52 0 M-37 -37 L37 37 M37 -37 L-37 37" stroke={C.paper} strokeWidth={2.5} />
        <circle r="8" fill={C.shemagh} />
        <path d="M-10 6 L-30 100 M10 6 L30 100" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <rect key={i} x={Math.cos((i * Math.PI) / 4) * 52 - 7} y={Math.sin((i * Math.PI) / 4) * 52 - 6} width="14" height="12" rx="3" fill={i % 2 ? C.mint : C.rose} strokeWidth={2.5} />
        ))}
      </g>
      <D x={40} y={66} w={110} mood="wow" />
      <rect y="186" width="320" height="14" fill="#1A100A" />
    </>
  ),

  /* رمضان: هلال وفانوس معلّق وصحن تمر */
  ramadan: (
    <>
      <rect width="320" height="200" fill={C.night} />
      <Sparkles pts={[[24, 30, 2], [150, 22, 3], [300, 26, 2], [210, 70, 2], [12, 130, 2], [296, 150, 3]]} color={C.saffron} />
      <path d="M262 22 A30 30 0 1 0 288 70 A24 24 0 1 1 262 22 Z" fill={C.saffron} {...line} strokeWidth={3} />
      <g {...line} strokeWidth={3}>
        <path d="M200 0 L200 40" fill="none" />
        <path d="M188 46 L212 46 L206 40 L194 40 Z" fill={C.shemagh} />
        <path d="M186 46 L214 46 L218 96 L182 96 Z" fill={C.saffron} />
        <path d="M193 52 L207 52 L209 90 L191 90 Z" fill={C.paper} strokeWidth={2} />
        <path d="M200 60 Q194 72 200 82 Q206 72 200 60 Z" fill={C.rose} strokeWidth={1.5} />
        <path d="M180 96 L220 96 L214 104 L186 104 Z" fill={C.shemagh} />
      </g>
      <g {...line} strokeWidth={3}>
        <ellipse cx="240" cy="168" rx="46" ry="12" fill={C.paper} />
        {[[218, 158], [234, 155], [250, 156], [264, 159], [226, 164], [244, 163], [258, 165]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="9" ry="5" fill="#7A3E1D" strokeWidth={2} transform={`rotate(${i % 2 ? 15 : -15} ${x} ${y})`} />
        ))}
      </g>
      <D x={36} y={60} w={116} mood="happy" />
      <rect y="186" width="320" height="14" fill="#1A100A" />
    </>
  ),

  /* اكشف الحقيقة: مكبّرة على ٤ بطاقات */
  truth: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <g {...line} strokeWidth={3}>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={196 + (i % 2) * 54} y={34 + Math.floor(i / 2) * 64} width="46" height="56" rx="6" fill={i === 2 ? C.saffron : C.paper} transform={`rotate(${i % 2 ? 6 : -6} ${219 + (i % 2) * 54} ${62 + Math.floor(i / 2) * 64})`} />
        ))}
      </g>
      <g fill={INK} fontFamily="QDots, QNums, Lalezar" fontSize="30" textAnchor="middle">
        <text x="219" y="74">؟</text>
        <text x="273" y="74">؟</text>
        <text x="219" y="138">✓</text>
        <text x="273" y="138">؟</text>
      </g>
      <D x={36} y={48} w={120}>
        <DetectiveHat />
      </D>
    </>
  ),

  /* براندات سعودية: أكياس تسوق بالأخضر */
  "saudi-brands": (
    <>
      <rect width="320" height="200" fill={C.cardamom} />
      <g {...line} strokeWidth={3.5}>
        <path d="M206 92 L278 92 L284 176 L200 176 Z" fill={C.paper} />
        <path d="M226 92 Q226 66 242 66 Q258 66 258 92" fill="none" />
        <path d="M240 120 Q232 136 242 150 Q252 136 244 120" fill={C.cardamom} strokeWidth={2.5} />
        <path d="M262 112 L310 112 L314 176 L258 176 Z" fill={C.saffron} />
        <path d="M276 112 Q276 94 286 94 Q296 94 296 112" fill="none" />
      </g>
      <D x={40} y={50} w={120} mood="happy" />
      <rect y="182" width="320" height="18" fill="#2F7D3A" />
    </>
  ),

  /* براندات عالمية: أكياس تسوق حول الكرة الأرضية */
  "world-brands": (
    <>
      <rect width="320" height="200" fill={C.rose} />
      <g transform="translate(250 84)" {...line} strokeWidth={3.5}>
        <circle r="44" fill={C.sky} />
        <path d="M-30 -20 Q-10 -30 -4 -12 Q6 4 -14 10 Q-26 16 -30 -4 Z M8 14 Q24 8 30 22 Q20 36 8 30 Z M12 -36 Q30 -30 34 -14 Q20 -16 12 -36 Z" fill={C.mint} strokeWidth={2.5} />
      </g>
      <g {...line} strokeWidth={3.5}>
        <path d="M196 140 L240 140 L244 190 L192 190 Z" fill={C.shemagh} />
        <path d="M208 140 Q208 124 218 124 Q228 124 228 140" fill="none" />
        <path d="M258 146 L300 146 L304 190 L254 190 Z" fill={C.coffee} />
        <path d="M270 146 Q270 132 279 132 Q288 132 288 146" fill="none" />
      </g>
      <D x={34} y={52} w={120} mood="wow" />
    </>
  ),

  /* حقائق عن دول: خريطة ودبوس */
  "country-facts": (
    <>
      <rect width="320" height="200" fill={C.sky} />
      <g {...line} strokeWidth={3.5}>
        <path d="M184 40 L236 30 L290 42 L306 160 L254 170 L200 160 Z" fill={C.paper} />
        <path d="M236 30 L254 170" fill="none" strokeDasharray="6 6" strokeWidth={2.5} />
        <path d="M200 70 Q220 60 230 80 Q236 100 214 104 Q198 100 200 70 Z M260 100 Q284 92 290 116 Q280 134 262 126 Z" fill={C.mint} strokeWidth={2.5} />
      </g>
      <g transform="translate(276 82)" {...line}>
        <path d="M0 34 Q-22 8 -22 -6 A22 22 0 0 1 22 -6 Q22 8 0 34 Z" fill={C.shemagh} />
        <circle cy="-6" r="8" fill={C.paper} />
      </g>
      <D x={36} y={50} w={120}>
        <SafariHat />
      </D>
    </>
  ),

  /* رؤية ٢٠٣٠: أبراج حديثة ورافعة */
  vision2030: (
    <>
      <rect width="320" height="200" fill="#E9F3EA" />
      <g {...line} strokeWidth={3.5}>
        <rect x="196" y="70" width="34" height="112" fill={C.cardamom} />
        <rect x="238" y="40" width="30" height="142" fill={C.paper} />
        <rect x="276" y="92" width="34" height="90" fill={C.saffron} />
        <path d="M184 30 L184 182 M184 34 L300 34 M184 34 L210 60" fill="none" />
        <path d="M284 34 L284 52" fill="none" />
        <rect x="276" y="52" width="16" height="10" fill={C.shemagh} strokeWidth={2.5} />
      </g>
      <g fill={INK} opacity="0.35">
        <rect x="204" y="84" width="6" height="8" /><rect x="216" y="84" width="6" height="8" /><rect x="204" y="104" width="6" height="8" /><rect x="216" y="104" width="6" height="8" />
        <rect x="246" y="56" width="6" height="8" /><rect x="256" y="56" width="6" height="8" /><rect x="246" y="76" width="6" height="8" /><rect x="256" y="76" width="6" height="8" />
      </g>
      <D x={40} y={52} w={120} mood="happy" />
      <rect y="182" width="320" height="18" fill={C.cardamom} />
    </>
  ),

  /* أرقام قياسية واختراعات: كأس ولمبة */
  records: (
    <>
      <rect width="320" height="200" fill={C.saffron} />
      <g transform="translate(244 104)" {...line} strokeWidth={3.5}>
        <path d="M-30 -50 L30 -50 L26 -10 Q22 12 0 14 Q-22 12 -26 -10 Z" fill={C.paper} />
        <path d="M-30 -42 Q-50 -40 -46 -20 Q-42 -6 -26 -8 M30 -42 Q50 -40 46 -20 Q42 -6 26 -8" fill="none" />
        <rect x="-8" y="14" width="16" height="22" fill={C.paper} />
        <rect x="-26" y="36" width="52" height="14" rx="3" fill={C.coffee} />
        <text x="0" y="-16" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="26" fill={C.shemagh} stroke="none">١</text>
      </g>
      <D x={40} y={52} w={120} mood="wow" />
      <rect y="182" width="320" height="18" fill="#E8A92A" />
    </>
  ),

  /* عملات ولغات: عملات وفقاعات كلام */
  currencies: (
    <>
      <rect width="320" height="200" fill={C.paper} />
      <g {...line} strokeWidth={3.5}>
        <path d="M196 30 L262 30 Q272 30 272 40 L272 64 Q272 74 262 74 L222 74 L208 88 L210 74 L196 74 Q186 74 186 64 L186 40 Q186 30 196 30 Z" fill={C.sky} />
        <path d="M242 92 L298 92 Q308 92 308 102 L308 122 Q308 132 298 132 L290 132 L292 144 L278 132 L242 132 Q232 132 232 122 L232 102 Q232 92 242 92 Z" fill={C.rose} />
      </g>
      <g fontFamily="QDots, QNums, Lalezar" fontSize="24" fill={INK} textAnchor="middle">
        <text x="229" y="61">أهلاً</text>
        <text x="270" y="121">Hi</text>
      </g>
      <g {...line} strokeWidth={3}>
        <ellipse cx="214" cy="176" rx="22" ry="8" fill={C.goldDark} />
        <ellipse cx="214" cy="168" rx="22" ry="8" fill={C.saffron} />
        <ellipse cx="214" cy="160" rx="22" ry="8" fill={C.saffron} />
        <circle cx="270" cy="168" r="18" fill={C.saffron} />
      </g>
      <text x="270" y="176" textAnchor="middle" fontFamily="QDots, QNums, Lalezar" fontSize="22" fill={INK}>$</text>
      <D x={36} y={52} w={120} mood="happy" />
    </>
  ),

  movies: (
    <>
      <rect width="320" height="200" fill={C.shemagh} />
      <path d="M0 0 Q30 60 0 120 Z M320 0 Q290 60 320 120 Z" fill="#A81E2C" />
      {/* شاشة السينما */}
      <rect x="168" y="26" width="132" height="82" rx="6" fill="#FFF6E9" {...line} />
      <path d="M200 82 L222 50 L240 72 L252 60 L270 82 Z" fill={C.mint} {...line} strokeWidth={3} />
      <circle cx="276" cy="46" r="8" fill={C.saffron} {...line} strokeWidth={3} />
      {/* كيس فشار */}
      <g transform="translate(236 140)" {...line} strokeWidth={3.5}>
        <circle cx="-12" cy="-18" r="10" fill="#FFF6E9" />
        <circle cx="4" cy="-22" r="11" fill="#FFF6E9" />
        <circle cx="16" cy="-14" r="9" fill="#FFF6E9" />
        <path d="M-22 -12 L22 -12 L16 44 L-16 44 Z" fill="#fff" />
        <path d="M-12 -12 L-8 44 M4 -12 L4 44 M14 -12 L10 44" stroke={C.shemagh} strokeWidth={5} />
      </g>
      <D x={34} y={46} w={124} mood="happy">
        <Sunglasses />
      </D>
    </>
  ),
  anime: (
    <>
      <rect width="320" height="200" fill="#FFE2EC" />
      {/* خطوط سرعة */}
      <g stroke="#F7B4C9" strokeWidth="6" strokeLinecap="round">
        <path d="M180 30 L310 20 M190 60 L316 56 M184 150 L312 160 M196 180 L300 192" />
      </g>
      {/* شمس يابانية */}
      <circle cx="252" cy="96" r="44" fill={C.shemagh} {...line} />
      {/* نجمة ونقاط */}
      <path d="M210 30 L214 40 L224 42 L216 48 L218 58 L210 52 L202 58 L204 48 L196 42 L206 40 Z" fill={C.saffron} {...line} strokeWidth={2.5} />
      <D x={40} y={48} w={124} mood="wow" />
      <Sparkles pts={[[30, 30, 4], [296, 150, 4], [170, 180, 3]]} color="#fff" />
    </>
  ),
  ucl: (
    <>
      <rect width="320" height="200" fill="#16224A" />
      {/* نجوم دوري الأبطال */}
      <g fill="#fff">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          const x = 248 + Math.cos(a) * 52;
          const y = 92 + Math.sin(a) * 52;
          return <path key={i} transform={`translate(${x} ${y}) scale(0.7)`} d="M0 -12 L3.5 -4 L12 -4 L5 2 L8 11 L0 5 L-8 11 L-5 2 L-12 -4 L-3.5 -4 Z" />;
        })}
      </g>
      {/* الكأس أبو أذنين */}
      <g transform="translate(248 96)" {...line} strokeWidth={3.5}>
        <path d="M-16 -30 Q-18 10 0 18 Q18 10 16 -30 Z" fill="#E8E2D6" />
        <path d="M-16 -24 Q-40 -30 -34 -4 Q-30 10 -12 8" fill="none" stroke="#E8E2D6" strokeWidth={8} />
        <path d="M-16 -24 Q-40 -30 -34 -4 Q-30 10 -12 8" fill="none" />
        <path d="M16 -24 Q40 -30 34 -4 Q30 10 12 8" fill="none" stroke="#E8E2D6" strokeWidth={8} />
        <path d="M16 -24 Q40 -30 34 -4 Q30 10 12 8" fill="none" />
        <path d="M-4 18 L-6 32 L6 32 L4 18 M-14 32 L14 32 L12 40 L-12 40 Z" fill="#E8E2D6" />
      </g>
      <D x={30} y={48} w={124} mood="happy" />
    </>
  ),
  "world-cup": (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <rect y="150" width="320" height="50" fill="#5DBB63" />
      {/* كأس العالم الذهبية */}
      <g transform="translate(250 96)" {...line} strokeWidth={3.5}>
        <path d="M-6 20 Q-26 -4 -14 -30 Q-4 -44 0 -48 Q4 -44 14 -30 Q26 -4 6 20 Z" fill={C.gold} />
        <circle cy="-40" r="16" fill={C.saffron} />
        <path d="M-10 -44 Q0 -36 10 -44" fill="none" stroke={C.goldDark} />
        <path d="M-14 20 L14 20 L18 44 L-18 44 Z" fill={C.goldDark} />
        <path d="M-18 34 L18 34" stroke={C.cardamom} strokeWidth={5} />
      </g>
      <D x={36} y={44} w={124} mood="wow" />
      <g transform="translate(176 168)" {...line} strokeWidth={3}>
        <circle r="14" fill="#fff" />
        <path d="M0 -5 L5 -1 L3 5 L-3 5 L-5 -1 Z" fill={INK} />
      </g>
      <Sparkles pts={[[210, 30, 5], [300, 40, 4], [290, 140, 3]]} color="#fff" />
    </>
  ),
  legends: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      {/* لوحة الشرف */}
      <g {...line} strokeWidth={3.5}>
        <rect x="186" y="28" width="112" height="140" rx="10" fill={C.paper} />
        <path d="M186 60 L298 60" />
        <path d="M206 84 L278 84 M206 108 L268 108 M206 132 L274 132" stroke="#C9B79A" strokeWidth={8} />
      </g>
      <path d="M242 36 L246 46 L256 48 L248 54 L250 64 L242 58 L234 64 L236 54 L228 48 L238 46 Z" fill={C.saffron} {...line} strokeWidth={2.5} />
      {/* قميص رقم ١٠ */}
      <g transform="translate(150 150)" {...line} strokeWidth={3}>
        <path d="M-18 -16 L-8 -22 Q0 -16 8 -22 L18 -16 L24 -4 L16 0 L14 24 L-14 24 L-16 0 L-24 -4 Z" fill={C.shemagh} />
        <text y="12" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff" stroke="none">١٠</text>
      </g>
      <D x={22} y={44} w={120} mood="happy">
        <ReadingGlasses />
      </D>
    </>
  ),
  "flag-pics": (
    <>
      <rect width="320" height="200" fill={C.sky} />
      {/* أعلام صغيرة مثل بطاقات */}
      <g {...line} strokeWidth={3}>
        <g transform="translate(196 34) rotate(-8)">
          <rect width="60" height="40" fill="#fff" />
          <circle cx="30" cy="20" r="10" fill={C.shemagh} strokeWidth={0} />
          <rect width="60" height="40" fill="none" />
        </g>
        <g transform="translate(244 70) rotate(7)">
          <rect width="60" height="40" fill={C.cardamom} />
          <rect y="0" width="20" height="40" fill={C.shemagh} />
          <rect width="60" height="40" fill="none" />
        </g>
        <g transform="translate(200 116) rotate(-4)">
          <rect width="60" height="40" fill="#2D7FD3" />
          <rect y="13" width="60" height="14" fill="#fff" />
          <rect width="60" height="40" fill="none" />
        </g>
      </g>
      <text x="300" y="186" textAnchor="end" fontSize="40" fontWeight="900" fill={INK}>؟</text>
      <D x={30} y={48} w={124} mood="think" />
    </>
  ),
  animals: (
    <>
      <rect width="320" height="200" fill="#FFE2A8" />
      <circle cx="56" cy="40" r="20" fill={C.saffron} />
      <path d="M0 160 Q160 140 320 160 L320 200 L0 200 Z" fill="#E9B970" />
      {/* جمل */}
      <g {...line}>
        <path d="M198 176 L198 130 M212 176 L214 132 M262 176 L262 130 M276 176 L274 128" strokeWidth="8" />
        <path d="M198 176 L198 130 M212 176 L214 132 M262 176 L262 130 M276 176 L274 128" stroke="#C98B4E" strokeWidth="3" />
        <path d="M186 132 Q184 104 206 100 Q216 70 234 96 Q248 66 266 98 Q290 100 288 132 Z" fill="#D9A066" />
        <path d="M190 116 Q172 112 168 84 Q166 66 176 52 L196 50 Q200 60 192 66 Q186 84 200 104 Z" fill="#D9A066" />
        <path d="M168 50 Q160 52 160 58 Q162 64 172 64 L196 62 Q198 52 190 48 Z" fill="#D9A066" />
      </g>
      <circle cx="180" cy="55" r="3" fill={INK} />
      <path d="M176 46 L180 40 L184 46" fill="#D9A066" {...line} strokeWidth={3} />
      <D x={40} y={48} w={118} mood="happy" />
    </>
  ),
  jobs: (
    <>
      <rect width="320" height="200" fill={C.sand} />
      <rect y="168" width="320" height="32" fill="#D7C3A3" />
      <g {...line}>
        <path d="M256 168 L272 100 L288 168 Z" fill="#FF8F3C" />
        <path d="M262 142 L282 142 M267 120 L277 120" stroke="#fff" strokeWidth="6" />
        <rect x="248" y="164" width="48" height="8" rx="2" fill="#FF8F3C" />
      </g>
      {/* صندوق عدة */}
      <g {...line}>
        <rect x="18" y="138" width="80" height="40" rx="5" fill={C.shemagh} />
        <path d="M42 138 L42 124 L74 124 L74 138" fill="none" strokeWidth="6" />
        <rect x="50" y="152" width="16" height="8" rx="2" fill={C.saffron} strokeWidth="3" />
      </g>
      <D x={110} y={36} w={124} mood="happy">
        <HardHat />
        {/* مفتاح ربط */}
        <g transform="rotate(-30 198 128)" {...line}>
          <rect x="192" y="100" width="12" height="56" rx="5" fill="#BDBDBD" />
          <path d="M186 100 Q186 84 198 82 L198 92 L206 92 L206 82 Q216 84 214 100 Z" fill="#BDBDBD" />
        </g>
      </D>
    </>
  ),
  home: (
    <>
      <rect width="320" height="200" fill="#FFE9D6" />
      <rect y="160" width="320" height="40" fill="#D9B48C" />
      {/* نافذة */}
      <g {...line}>
        <rect x="200" y="24" width="90" height="76" rx="6" fill={C.sky} />
        <path d="M245 24 L245 100 M200 62 L290 62" />
        <path d="M192 18 Q220 40 214 106 L196 106 Z M298 18 Q270 40 276 106 L294 106 Z" fill={C.shemagh} strokeWidth="3" />
      </g>
      {/* أبجورة */}
      <g {...line}>
        <path d="M262 170 L262 126" strokeWidth="5" />
        <path d="M246 172 L278 172" strokeWidth="6" />
        <path d="M244 126 L280 126 L272 100 L252 100 Z" fill={C.saffron} />
      </g>
      {/* نبتة */}
      <g {...line}>
        <path d="M24 176 L48 176 L44 150 L28 150 Z" fill="#A8794B" />
        <path d="M36 150 Q20 120 30 100 Q40 124 36 150 Q50 118 62 112 Q54 136 36 150" fill={C.cardamom} strokeWidth="3" />
      </g>
      <ellipse cx="150" cy="178" rx="96" ry="12" fill={C.shemagh} opacity="0.85" />
      <D x={92} y={48} w={118} mood="happy" />
    </>
  ),
  sports: (
    <>
      <rect width="320" height="200" fill={C.mint} />
      <rect y="164" width="320" height="36" fill="#E0835B" />
      <path d="M0 176 L320 176 M0 190 L320 190" stroke="#fff" strokeWidth="3" />
      {/* كأس */}
      <g {...line}>
        <path d="M222 30 L290 30 Q290 92 256 100 Q222 92 222 30 Z" fill={C.saffron} />
        <path d="M222 40 Q200 40 202 58 Q204 74 226 76 M290 40 Q312 40 310 58 Q308 74 286 76" fill="none" strokeWidth="5" />
        <path d="M250 100 L262 100 L264 126 L248 126 Z" fill={C.goldDark} />
        <rect x="232" y="126" width="48" height="16" rx="3" fill={INK} />
        <path d="M256 46 L260 58 L272 58 L262 66 L266 78 L256 70 L246 78 L250 66 L240 58 L252 58 Z" fill={C.paper} strokeWidth="2" />
      </g>
      <D x={56} y={40} w={124} mood="wow">
        <Medal />
      </D>
      <Sparkles pts={[[206, 20, 7], [300, 108, 6], [30, 30, 6]]} color={C.paper} />
    </>
  ),
  countries: (
    <>
      <rect width="320" height="200" fill={C.sky} />
      {/* زينة أعلام بدون رموز */}
      <path d="M0 18 Q160 54 320 18" fill="none" stroke={INK} strokeWidth="3" />
      {[C.shemagh, C.saffron, C.cardamom, "#2F7DD1", C.paper, "#B07CC6", C.shemagh, C.saffron].map((c, i) => {
        const x = 20 + i * 38;
        const y = 18 + 36 * (1 - ((x - 160) / 160) ** 2) * 0.9;
        return <path key={i} d={`M${x - 12} ${y} L${x + 12} ${y} L${x} ${y + 26} Z`} fill={c} {...line} strokeWidth={2.5} />;
      })}
      <rect y="168" width="320" height="32" fill="#BFD9A8" />
      <g {...line}>
        <circle cx="250" cy="120" r="44" fill="#5BB3E6" />
        <path d="M222 96 Q238 88 246 102 Q240 118 226 114 Q218 106 222 96 Z M256 114 Q274 108 280 124 Q274 144 260 140 Q252 128 256 114 Z" fill={C.cardamom} strokeWidth="3" />
        <path d="M250 164 L250 176 M228 178 L272 178" strokeWidth="6" />
      </g>
      <D x={60} y={46} w={120} mood="happy" />
    </>
  ),
  drinks: (
    <>
      <rect width="320" height="200" fill="#FFE7B8" />
      <rect y="166" width="320" height="34" fill="#E6C48C" />
      {/* عصير */}
      <g {...line}>
        <path d="M228 168 L220 70 L280 70 L272 168 Z" fill="#E6F6FF" />
        <path d="M226 100 L274 100 L270 164 L230 164 Z" fill="#FF8F3C" strokeWidth="0" />
        <path d="M260 70 L276 26 L290 26" fill="none" stroke={C.shemagh} strokeWidth="6" />
        <circle cx="230" cy="70" r="12" fill="#FFD43C" strokeWidth="3" />
      </g>
      {/* استكانة شاهي */}
      <g {...line}>
        <path d="M36 140 Q32 124 42 114 L74 114 Q84 124 80 140 Q76 168 58 168 Q40 168 36 140 Z" fill="#C0392B" fillOpacity="0.85" />
        <ellipse cx="58" cy="172" rx="32" ry="6" fill={C.paper} />
      </g>
      <path d="M52 104 Q46 92 54 82 M66 104 Q60 92 68 82" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <D x={96} y={46} w={120} mood="happy" />
    </>
  ),
};

/** لكل اسم رسمة؛ لو الاسم مو معروف يطلع مشهد منوّع */
export const SCENE_IDS = Object.keys(scenes);

export default function Scene({ id, className, label }: { id: string; className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 320 200"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      preserveAspectRatio="xMidYMid slice"
    >
      {scenes[id] ?? scenes.mix}
    </svg>
  );
}
