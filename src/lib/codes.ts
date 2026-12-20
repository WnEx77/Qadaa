import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

/** هذا الملف للسيرفر بس */
const PEPPER = process.env.SUPABASE_SECRET_KEY || "qadaa-dev";

export const CODE_TTL_MIN = 10;
export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_S = 60;
export const MAX_SENDS_PER_HOUR = 6;

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

export const hashCode = (uid: string, code: string) => createHmac("sha256", PEPPER).update(`${uid}:${code}`).digest("hex");

export function sameHash(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** يقبل الأرقام العربية والمسافات */
export const cleanCode = (raw: string) =>
  raw.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "");
