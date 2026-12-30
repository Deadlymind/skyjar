// Lets the app open without a connection after the first visit.
// With a connection everything comes from the web, so nobody is stuck with an old version.
// tools/offline.mjs writes the next two lines.
const version = "";
const files = [];

const name = "app-" + version;
self.addEventListener("install", (event) => event.waitUntil((async () => {
  const cache = await caches.open(name);
  await cache.addAll(files.map((file) => new Request(file, { cache: "no-cache" })));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== name) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  event.respondWith((async () => {
    const stored = async () => (await caches.match(request, { ignoreSearch: true, cacheName: name })) ?? (request.mode === "navigate" ? caches.match("./", { cacheName: name }) : undefined);
    try {
      // A very slow connection counts as none, if the file is here.
      const web = fetch(request), late = new Promise((done) => setTimeout(done, 4000)), first = await Promise.race([web, late]);
      return first ?? (await stored()) ?? (await web);
    } catch (error) {
      const file = await stored();
      if (file) return file;
      throw error;
    }
  })());
});
