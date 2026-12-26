/**
 * أصوات قعدة: كلها تتولّد بالكود (Web Audio)، بدون ملفات تحميل.
 * المتصفح ما يسمح بالصوت إلا بعد أول ضغطة من المستخدم، وهذا يصير طبيعي لما يضغطون «ابدأ».
 */

const KEY = "qadaa-sound";
let ctx: AudioContext | null = null;

export function soundEnabled() {
  // اللاعبين الافتراضيين بلوحة التجربة ساكتين، عشان ما يطلع الصوت عشر مرات
  if (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("tester")
  )
    return false;
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  localStorage.setItem(KEY, on ? "on" : "off");
}

let bus: AudioNode | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !soundEnabled()) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      // كل الأصوات تمر على ضاغط خفيف: ما فيه صوت يطلع فجأة عالي، والطبقات تندمج
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 4;
      const master = ctx.createGain();
      master.gain.value = 0.9;
      comp.connect(master).connect(ctx.destination);
      bus = comp;
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

const out = (a: AudioContext) => bus ?? a.destination;

/** ضجيج قصير مفلتر: للهبّة والطبل والطقطقة (أصوات طبيعية أكثر من النغمات) */
function noise(at: number, dur: number, vol: number, freq: number, q = 1, sweepTo?: number, type: BiquadFilterType = "bandpass") {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out(a));
  src.start(t);
  src.stop(t + dur + 0.02);
}

type Wave = OscillatorType;

/** نغمة وحدة: تردد، متى تبدأ (ثواني من الحين)، كم تطول، ونوع الموجة */
function tone(
  freq: number,
  at: number,
  dur: number,
  type: Wave = "sine",
  vol = 0.16,
  slideTo?: number,
) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(out(a));
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** نغمة «جرس» ناعمة: أساسية + توافقية خفيفة فوقها */
function bell(freq: number, at: number, dur: number, vol = 0.12) {
  tone(freq, at, dur, "sine", vol);
  tone(freq * 2, at, dur * 0.6, "sine", vol * 0.25);
}

export const sfx = {
  /** صح: ثلاث نغمات جرس طالعة */
  correct() {
    bell(659, 0, 0.18);
    bell(784, 0.08, 0.18);
    bell(1047, 0.16, 0.35, 0.13);
  },
  /** غلط: «بووو» قصيرة نازلة */
  wrong() {
    tone(196, 0, 0.22, "triangle", 0.13, 150);
    tone(147, 0.17, 0.32, "triangle", 0.12, 104);
  },
  /** جرس: أحد ضغط أول */
  buzz() {
    tone(880, 0, 0.09, "square", 0.06);
    bell(1175, 0.08, 0.22, 0.1);
  },
  /** تكّة العد التنازلي: خشبية خفيفة */
  tick() {
    noise(0, 0.035, 0.18, 2400, 6);
  },
  /** طقّة: خيار طلع أو لاعب دخل */
  pop() {
    tone(520, 0, 0.09, "sine", 0.13, 980);
  },
  /** نقرة خفيفة: ضغطت خيار بجوالك */
  tap() {
    noise(0, 0.025, 0.12, 3200, 3);
    tone(900, 0, 0.04, "sine", 0.06);
  },
  /** هبّة هوا: جولة أو شاشة جديدة */
  whoosh() {
    noise(0, 0.38, 0.09, 400, 0.8, 3000);
  },
  /** ٣، ٢ … (عد ما قبل اللعبة) */
  count() {
    bell(660, 0, 0.16, 0.1);
  },
  /** يلا! (آخر العد) */
  go() {
    bell(990, 0, 0.3, 0.13);
    bell(1320, 0.05, 0.3, 0.06);
  },
  /** طبل قبل إعلان البطل (حوالي ثانية) */
  drum() {
    for (let i = 0; i < 14; i++) noise(i * 0.075, 0.07, 0.07 + i * 0.006, 180, 1.2, undefined, "lowpass");
  },
  /** ليل المافيا */
  night() {
    tone(196, 0, 0.6, "sine", 0.12, 147);
    tone(147, 0.35, 0.7, "sine", 0.1, 110);
  },
  /** فوز: «تا-دا» قصيرة مع لمعة (مو موسيقى) */
  win() {
    bell(784, 0, 0.16, 0.12);
    bell(1047, 0.13, 0.5, 0.14);
    tone(1568, 0.13, 0.5, "sine", 0.05);
    // لمعة الكونفيتي
    for (let i = 0; i < 6; i++) tone(2200 + i * 260, 0.3 + i * 0.05, 0.08, "sine", 0.025);
  },
  /** القاتل في تلميحة */
  doom() {
    tone(110, 0, 0.9, "sawtooth", 0.08, 55);
    noise(0, 0.6, 0.05, 200, 1, 80, "lowpass");
  },
};
