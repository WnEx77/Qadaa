/** رقم الجوال بصيغة وحدة (+9665XXXXXXXX) عشان ما يتكرر بكتابة ثانية. يرجّع null لو الرقم غلط */
export function normalizePhone(raw: string): string | null {
  const digits = raw
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[\s\-().]/g, "");
  let n = digits;
  if (n.startsWith("00")) n = "+" + n.slice(2);
  // سعودي: 05xxxxxxxx أو 5xxxxxxxx أو 9665xxxxxxxx
  if (/^05\d{8}$/.test(n)) return "+966" + n.slice(1);
  if (/^5\d{8}$/.test(n)) return "+966" + n;
  if (/^9665\d{8}$/.test(n)) return "+" + n;
  if (/^\+9665\d{8}$/.test(n)) return n;
  if (n.startsWith("+966")) return null; // سعودي بس مو جوال
  // دولي: + ثم ٨ إلى ١٥ رقم
  if (/^\+[1-9]\d{7,14}$/.test(n)) return n;
  return null;
}

/** شكل الرقم للعرض: +966 5X XXX XXXX */
export function prettyPhone(p: string): string {
  const m = /^\+966(5\d)(\d{3})(\d{4})$/.exec(p);
  return m ? `+966 ${m[1]} ${m[2]} ${m[3]}` : p;
}
