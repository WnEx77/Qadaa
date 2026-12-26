// قعدة: عامل خدمة بسيط يخلي الموقع يتثبت كأنه تطبيق ويفتح أسرع.
// - ملفات الشكل (الخطوط والصور وملفات Next الثابتة) تنحفظ وتنقرا من الجهاز.
// - الصفحات تنجاب من النت دايم (عشان تكون محدّثة)، ولو ما فيه نت تطلع صفحة «ما فيه اتصال».
// - البيانات المباشرة (Supabase وFirebase والـ API) ما نلمسها أبد.
const VERSION = "qaada-v1";
const STATIC = `${VERSION}-static`;
const OFFLINE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE, "/icon-192.png", "/fonts-nums.woff2", "/fonts-dots.woff2"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/__/")) return;

  // الصفحات: من النت، ولو انقطع تطلع صفحة «ما فيه اتصال»
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }

  // ملفات ثابتة: من الجهاز أول، وتنحفظ أول مرة
  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    /\.(?:woff2?|png|jpg|jpeg|svg|webp|ico)$/.test(url.pathname);
  if (isStatic) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
