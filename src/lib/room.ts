import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * مفاتيح Supabase العامة. المفتاح «publishable» مصمم ينكشف في المتصفح،
 * فوجوده في الكود آمن. تقدر تغيّرها من متغيرات البيئة في Vercel.
 */
const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://pmirsjwkdvfdkrfxslem.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_U4lk0p-j6yBBb2-EH8EdEQ_gLEzVIp6";

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY);
  return client;
}

export type TeamId = "a" | "b";

export type Team = { id: TeamId; name: string; emoji: string };

export const DEFAULT_TEAMS: Team[] = [
  { id: "a", name: "الصقور", emoji: "🦅" },
  { id: "b", name: "النمور", emoji: "🐆" },
];

export type PlayerMeta = {
  role: "player";
  id: string;
  name: string;
  emoji: string;
  team: TeamId;
  pin?: string;
};

export type HostMeta = { role: "host"; id: string };

export type Meta = PlayerMeta | HostMeta;

/** ما يرسله المضيف لكل الجوالات */
export type RoomState = {
  status: "lobby" | "started";
  teams: Team[];
  presenterId: string | null;
};

export const AVATARS = ["😎", "🤓", "🥸", "🤠", "😂", "🥳", "🤩", "😇", "🦁", "🐫"];

export const channelName = (code: string) => `qadaa-room-${code}`;

/** يحوّل الأرقام العربية إلى إنجليزية ويشيل أي شي غير رقم */
export function normalizeDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/\D/g, "");
}

export function randomDigits(length: number) {
  let s = "";
  for (let i = 0; i < length; i++) s += Math.floor(Math.random() * 10);
  if (s.startsWith("0")) s = String(1 + Math.floor(Math.random() * 9)) + s.slice(1);
  return s;
}

/** معرّف ثابت لهذا الجهاز، عشان لو انقطع النت يرجع اللاعب بنفس مكانه */
export function deviceId() {
  const KEY = "qadaa-device-id";
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

/** يفك قائمة الحضور من Supabase إلى قائمة بسيطة */
export function flattenPresence(state: Record<string, Meta[]>): Meta[] {
  return Object.values(state).map((metas) => metas.at(-1)!).filter(Boolean);
}
