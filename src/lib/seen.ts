/**
 * ذاكرة «انلعب قبل» لكل جهاز: نخلي اللي ما انلعب يطلع أول، ولو خلص كل شي نرجع للأقدم.
 * كل نوع محتوى له مفتاح خاص في localStorage يبدأ بـ qadaa-seen-
 */

const PREFIX = "qadaa-seen-";
const LIMIT = 2000;

function read(kind: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + kind) ?? "[]");
  } catch {
    return [];
  }
}

export function markSeenIds(kind: string, ids: string[]) {
  const all = [...read(kind).filter((x) => !ids.includes(x)), ...ids].slice(-LIMIT);
  localStorage.setItem(PREFIX + kind, JSON.stringify(all));
}

/** يرتّب القائمة: اللي ما انلعب (عشوائي) أول، وبعده اللي انلعب من الأقدم للأحدث */
export function unseenFirst<T>(kind: string, items: T[], idOf: (x: T) => string): T[] {
  const seen = read(kind);
  const order = new Map(seen.map((id, i) => [id, i]));
  const fresh = items.filter((x) => !order.has(idOf(x))).sort(() => Math.random() - 0.5);
  const old = items.filter((x) => order.has(idOf(x))).sort((a, b) => order.get(idOf(a))! - order.get(idOf(b))!);
  return [...fresh, ...old];
}

/** كم شي انلعب على هذا الجهاز، بكل الأنواع */
export function seenCount(): number {
  let n = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(PREFIX)) {
      try {
        n += JSON.parse(localStorage.getItem(k) ?? "[]").length;
      } catch {}
    }
  }
  return n;
}

/** يصفّر الذاكرة: كل الأسئلة والكلمات ترجع كأنها جديدة */
export function resetSeen() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(PREFIX)) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}
