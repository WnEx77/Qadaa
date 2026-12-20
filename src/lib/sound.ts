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

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !soundEnabled()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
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
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  /** صح: ثلاث نغمات طالعة */
  correct() {
    tone(523, 0, 0.14, "triangle");
    tone(659, 0.09, 0.14, "triangle");
    tone(784, 0.18, 0.26, "triangle");
  },
  /** غلط: نغمتين نازلة */
  wrong() {
    tone(220, 0, 0.18, "sawtooth", 0.08, 180);
    tone(165, 0.16, 0.3, "sawtooth", 0.08, 120);
  },
  /** جرس: أحد ضغط أول */
  buzz() {
    tone(880, 0, 0.09, "square", 0.08);
    tone(1175, 0.1, 0.16, "square", 0.08);
  },
  /** تكّة العد التنازلي */
  tick() {
    tone(1000, 0, 0.05, "square", 0.05);
  },
  /** طقّة خفيفة: خيار طلع أو لاعب دخل */
  pop() {
    tone(620, 0, 0.08, "sine", 0.12, 900);
  },
  /** هبّة: جولة جديدة */
  whoosh() {
    tone(240, 0, 0.35, "sine", 0.1, 720);
  },
  /** ليل المافيا */
  night() {
    tone(196, 0, 0.6, "sine", 0.12, 147);
    tone(147, 0.35, 0.7, "sine", 0.1, 110);
  },
  /** فوز: نغمة احتفال */
  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone(f, i * 0.12, 0.22, "triangle", 0.14),
    );
    tone(1047, 0.5, 0.5, "triangle", 0.12);
    tone(1319, 0.5, 0.5, "sine", 0.08);
  },
  /** القاتل في تلميحة */
  doom() {
    tone(110, 0, 0.9, "sawtooth", 0.1, 55);
  },
};
