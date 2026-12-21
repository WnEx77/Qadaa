import { SAUDI_MAP } from "./geo-saudi";
import { supabase } from "./room";

/** وين الصورة؟ */
export type GeoPlace = {
  id: string;
  difficulty: number;
  image_url: string;
  lat: number;
  lng: number;
  place: string;
  credit: string | null;
};
export type LatLng = { lat: number; lng: number };

const M = SAUDI_MAP;
export const toXY = ({ lat, lng }: LatLng) => ({ x: (lng - M.LON0) * M.K * M.S, y: (M.LAT1 - lat) * M.S });
export const toLatLng = (x: number, y: number): LatLng => ({ lat: M.LAT1 - y / M.S, lng: x / (M.K * M.S) + M.LON0 });

/** المسافة بالكيلو (هافرساين) */
export function distanceKm(a: LatLng, b: LatLng) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** النقاط من ١٠: داخل ١٠ كيلو تقريباً كاملة، وتنزل كل ما بعدت */
export function geoScore(km: number) {
  return Math.round(10 * Math.exp(-Math.max(0, km - 5) / 250) * 10) / 10;
}

export const kmText = (km: number) =>
  km < 1 ? "أقل من كيلو" : `${Math.round(km).toLocaleString("ar-SA")} كم`;

const SEEN = "qaada-geo-seen";

/** صور الجولة: من السهل للصعب، والصور اللي ما شافها الجهاز أول */
export async function loadGeoPlaces(count: number, mode = "saudi"): Promise<GeoPlace[]> {
  const { data, error } = await supabase()
    .from("geo_places")
    .select("id, difficulty, image_url, lat, lng, place, credit")
    .eq("mode", mode);
  if (error) throw new Error(error.message);
  let seen: string[] = [];
  try {
    seen = JSON.parse(localStorage.getItem(SEEN) ?? "[]");
  } catch {}
  const shuffle = <T,>(a: T[]) => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const pool = shuffle((data ?? []) as GeoPlace[]).sort((a, b) => Number(seen.includes(a.id)) - Number(seen.includes(b.id)));
  // توزيع الصعوبة: الثلث الأول سهل، بعده متوسط، والأخير صعب
  const want = Array.from({ length: count }, (_, i) => 1 + Math.min(2, Math.floor((i * 3) / count)));
  const picked: GeoPlace[] = [];
  for (const d of want) {
    const p = pool.find((x) => x.difficulty === d && !picked.includes(x)) ?? pool.find((x) => !picked.includes(x));
    if (p) picked.push(p);
  }
  try {
    const next = [...picked.map((p) => p.id), ...seen.filter((id) => !picked.some((p) => p.id === id))].slice(0, 200);
    if (pool.length && pool.every((p) => next.includes(p.id))) localStorage.setItem(SEEN, JSON.stringify(picked.map((p) => p.id)));
    else localStorage.setItem(SEEN, JSON.stringify(next));
  } catch {}
  return picked;
}
