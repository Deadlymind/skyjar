// Lets the app open without a connection after the first visit.
// With a connection everything comes from the web, so nobody is stuck with an old version.
// tools/offline.mjs writes the next two lines.
const version = "0d0ad9a89b";
const files = ["./","app.webmanifest","example.json","example.mp4","fonts/outfit.woff2","icon-180.png","icon-192.png","icon-512.png","icon.svg","src/app.js","src/bang.js","src/box.js","src/burst.js","src/clearest.js","src/clip.js","src/drawings.js","src/ear.js","src/film.js","src/finder.js","src/flower.js","src/heights.js","src/kinds.js","src/line.js","src/link.js","src/look.js","src/metres.js","src/reader.js","src/ring.js","src/round.js","src/shape.js","src/share.js","src/shelf.js","src/sill.js","src/sound.js","src/speaker.js","src/steady.js","src/take.js","src/tapped.js","src/taught.js","src/why.js","src/words.js","src/worker.js","src/worth.js","styles/main.css","vendor/three.core.js","vendor/three.module.min.js"];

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
