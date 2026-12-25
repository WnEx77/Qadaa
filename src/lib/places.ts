/** Google Places API (New): للسيرفر بس، المفتاح ما يطلع للمتصفح.
 *  حسب شروط قوقل: نحفظ رقم المكان (place_id) بس، والصورة نجيبها كل مرة من جديد
 *  ونعرض معها اسم صاحبها و«Google Maps». */

import { HttpError } from "./server";

const KEY = process.env.GOOGLE_PLACES_KEY ?? "";
const BASE = "https://places.googleapis.com/v1";

export const placesReady = () => Boolean(KEY);

function need() {
  if (!KEY) throw new HttpError(503, "GOOGLE_PLACES_KEY ناقص في إعدادات Vercel");
}

type Author = { displayName?: string; uri?: string };
type Photo = { name: string; widthPx?: number; heightPx?: number; authorAttributions?: Author[] };
type Component = { longText?: string; types?: string[] };
type RawPlace = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  addressComponents?: Component[];
  photos?: Photo[];
  primaryTypeDisplayName?: { text: string };
};

export type PlacePhoto = { uri: string; author: string; authorUri: string | null };

/** «حي الملقا» → «الملقا» */
export const cleanHood = (s: string) => s.replace(/^حي\s+/, "").trim();

function hoodOf(p: RawPlace): string | null {
  const c = p.addressComponents ?? [];
  const pick = (t: string) => c.find((x) => x.types?.includes(t) && x.longText && !/\d/.test(x.longText))?.longText;
  const h = pick("neighborhood") ?? pick("sublocality_level_1") ?? pick("sublocality") ?? null;
  return h ? cleanHood(h) : null;
}

async function media(photo: Photo, width: number): Promise<PlacePhoto> {
  const r = await fetch(`${BASE}/${photo.name}/media?maxWidthPx=${width}&skipHttpRedirect=true`, {
    headers: { "X-Goog-Api-Key": KEY },
    cache: "no-store",
  });
  if (!r.ok) throw new HttpError(502, `قوقل رفض الصورة (${r.status})`);
  const d = (await r.json()) as { photoUri: string };
  const a = photo.authorAttributions?.[0];
  return { uri: d.photoUri, author: a?.displayName ?? "Google Maps", authorUri: a?.uri ?? null };
}

/** بحث أماكن في الرياض */
export async function searchPlaces(query: string) {
  need();
  const r = await fetch(`${BASE}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": KEY,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.addressComponents,places.photos,places.primaryTypeDisplayName",
    },
    body: JSON.stringify({
      textQuery: query,
      languageCode: "ar",
      regionCode: "SA",
      pageSize: 10,
      locationBias: { circle: { center: { latitude: 24.7136, longitude: 46.6753 }, radius: 40000 } },
    }),
    cache: "no-store",
  });
  if (!r.ok) throw new HttpError(502, `قوقل رفض البحث (${r.status}): ${(await r.text()).slice(0, 200)}`);
  const d = (await r.json()) as { places?: RawPlace[] };
  return (d.places ?? []).map((p) => ({
    id: p.id,
    name: p.displayName?.text ?? "",
    address: p.formattedAddress ?? "",
    kind: p.primaryTypeDisplayName?.text ?? "",
    hood: hoodOf(p),
    photos: Math.min(p.photos?.length ?? 0, 10),
  }));
}

async function photosOf(id: string): Promise<Photo[]> {
  const r = await fetch(`${BASE}/places/${encodeURIComponent(id)}?languageCode=ar`, {
    headers: { "X-Goog-Api-Key": KEY, "X-Goog-FieldMask": "photos" },
    cache: "no-store",
  });
  if (!r.ok) throw new HttpError(502, `قوقل ما لقى المكان (${r.status})`);
  const raw = await r.text();
  const photos = (JSON.parse(raw) as { photos?: Photo[] }).photos ?? [];
  if (!photos.length) throw new HttpError(404, `قوقل ما رجّع صور لهالمكان: ${raw.slice(0, 300)}`);
  return photos;
}

/** كل صور المكان (صغيرة) عشان المدير يختار وحدة */
export async function placeThumbs(id: string) {
  need();
  const photos = (await photosOf(id)).slice(0, 10);
  return Promise.all(photos.map((p) => media(p, 400)));
}

/** صورة وحدة كبيرة للعب */
export async function placePhoto(id: string, n: number): Promise<PlacePhoto> {
  need();
  const photos = await photosOf(id);
  const photo = photos[n] ?? photos[0];
  if (!photo) throw new HttpError(404, "المكان ما له صور");
  return media(photo, 1200);
}

/** صيغة الصورة في جدول الأسئلة: gplace:<place_id>#<رقم الصورة> */
export const GPLACE = /^gplace:([A-Za-z0-9_-]{10,300})(?:#(\d{1,2}))?$/;
