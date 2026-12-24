// The host lets browsers keep files for ten minutes only. Built files carry a fingerprint in their name and never change,
// so a returning visitor can reuse them without asking. Pages, sign-in and account data are never touched here.
const STORE = "parset-files-1", LIMIT = 160;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("parset-files-") && name !== STORE) await caches.delete(name);
})()));
const keep = async (request, response) => {
  if (response.status !== 200 || response.type !== "basic") return;
  const store = await caches.open(STORE);
  await store.put(request, response);
  const kept = await store.keys();
  for (const old of kept.slice(0, Math.max(0, kept.length - LIMIT))) await store.delete(old);
};
self.addEventListener("fetch", event => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin || request.headers.has("range")) return;
  if (!/^\/assets\/.+-[\w-]{8}\.\w+$/.test(url.pathname)) return;
  event.respondWith((async () => {
    const store = await caches.open(STORE).catch(() => null), saved = await store?.match(request).catch(() => undefined);
    if (saved) return saved;
    const response = await fetch(request);
    if (store) event.waitUntil(keep(request, response.clone()).catch(() => {}));
    return response;
  })());
});
