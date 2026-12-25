// أدوات مشتركة لسكربتات الأسئلة: قراءة .env.local وفتح اتصال Supabase بالمفتاح السري
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

export function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

export function db() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://pmirsjwkdvfdkrfxslem.supabase.co";
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) {
    console.error("SUPABASE_SECRET_KEY ناقص. حطه في .env.local (الملف مستثنى من git ولا تشاركه مع أحد).");
    process.exit(1);
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** سطر لكل سؤال: أسهل للقراءة وللمقارنة في git */
export const toFile = (items) => "[\n" + items.map((i) => JSON.stringify(i)).join(",\n") + "\n]\n";
