/** وسائل «لوحة التحدي»: كل فريق يختار عدد منها قبل اللعب، وكل وسيلة تنستخدم مرة وحدة */
import type { HelperId } from "./room";

export type HelperDef = {
  id: HelperId;
  icon: string;
  title: string;
  desc: string;
  /** before: تنفعّل قبل اختيار السؤال، during: وقت السؤال */
  when: "before" | "during";
};

export const HELPERS: HelperDef[] = [
  { id: "double", icon: "✖️٢", title: "دبّلها", desc: "لو جاوبتوا صح النقاط ضعف", when: "before" },
  { id: "allin", icon: "🎯", title: "كل شي أو لا شي", desc: "صح: النقاط ×٣، غلط: تنخصم منكم", when: "before" },
  { id: "shield", icon: "🛡️", title: "الدرع", desc: "لو غلطتوا، الفريق الثاني ما يقدر يسرق", when: "before" },
  { id: "pit", icon: "🕳️", title: "الحفرة", desc: "لو جاوبتوا صح، تنخصم نفس النقاط من الفريق الثاني", when: "during" },
  { id: "block", icon: "🚫", title: "الحظر", desc: "الفريق الثاني ما يجاوب على هالسؤال", when: "during" },
  { id: "swap", icon: "🔄", title: "تغيير السؤال", desc: "سؤال ثاني بنفس الفئة والنقاط", when: "during" },
  { id: "time", icon: "⏱️", title: "وقت إضافي", desc: "+٣٠ ثانية على هالسؤال", when: "during" },
  { id: "call", icon: "📞", title: "اتصال بصديق", desc: "٣٠ ثانية تتصلون أو تسألون أحد برا الفريق", when: "during" },
  { id: "two", icon: "✌️", title: "جوابين", desc: "تقولون جوابين، ولو واحد منهم صح تنحسب", when: "during" },
];

export const helperOf = (id: HelperId) => HELPERS.find((h) => h.id === id)!;
