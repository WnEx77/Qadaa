import { SAUDI_MAP } from "./geo-saudi";
import { GULF_MAP } from "./geo-gulf";
import { WORLD_MAP } from "./geo-world";

/** خرائط «وين الصورة؟». كلها بنفس الإسقاط: x = (خط الطول - LON0) × K × S ، y = (LAT1 - خط العرض) × S */
export type MapId = "saudi" | "gulf" | "world";
export type GeoMap = {
  id: MapId;
  label: string;
  W: number;
  H: number;
  LON0: number;
  LAT1: number;
  K: number;
  S: number;
  neigh: readonly string[];
  regions: readonly string[];
  cities: readonly { name: string; x: number; y: number; tier: number }[];
  /** النقاط: داخل near كيلو كاملة، وتنزل كل decay كيلو */
  near: number;
  decay: number;
  /** أقصى تكبير (كم مرة) */
  maxZoom: number;
  /** حدود اللي ينقبل فيه الدبوس */
  bounds: { lat: [number, number]; lng: [number, number] };
  /** تكبير لازم عشان تطلع أسماء المدن من المستوى ٢ و٣ */
  tierZoom: [number, number];
};

export const MAPS: Record<MapId, GeoMap> = {
  saudi: {
    ...SAUDI_MAP,
    id: "saudi",
    label: "🇸🇦 السعودية",
    near: 5,
    decay: 250,
    maxZoom: 10,
    bounds: { lat: [15, 33], lng: [33, 57] },
    tierZoom: [1.8, 3.2],
  },
  gulf: {
    ...GULF_MAP,
    id: "gulf",
    label: "🌴 الخليج",
    near: 3,
    decay: 120,
    maxZoom: 12,
    bounds: { lat: [15, 31], lng: [45, 61] },
    tierZoom: [1.6, 3],
  },
  world: {
    ...WORLD_MAP,
    id: "world",
    label: "🌍 العالم",
    near: 25,
    decay: 1500,
    maxZoom: 40,
    bounds: { lat: [-60, 85], lng: [-180, 180] },
    tierZoom: [2.2, 5],
  },
};

export const mapOf = (id: string | null | undefined): GeoMap => MAPS[(id as MapId) ?? "saudi"] ?? MAPS.saudi;
