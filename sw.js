// Lets the app open without a connection after the first visit.
// With a connection everything comes from the web, so nobody is stuck with an old version.
// tools/offline.mjs writes the next two lines.
const version = "ed72353714";
const files = ["./","app.webmanifest","example.json","example.mp4","fonts/outfit.woff2","icon-180.png","icon-192.png","icon-512.png","icon.svg","pictures/sill-low.webp","pictures/sill-phone.webp","pictures/sill-square.webp","pictures/sill-wide.webp","src/app.js","src/arrive.js","src/bang.js","src/box.js","src/burst.js","src/clearest.js","src/clip.js","src/ear.js","src/film.js","src/finder.js","src/flower.js","src/frame.mjs","src/heights.js","src/kinds.js","src/line.js","src/link.js","src/look.js","src/metres.js","src/reader.js","src/ring.js","src/round.js","src/shape.js","src/share.js","src/shelf.js","src/sill.js","src/sound.js","src/speaker.js","src/steady.js","src/steps.js","src/take.js","src/tapped.js","src/taught.js","src/why.js","src/words.js","src/worker.js","src/worth.js","styles/main.css","vendor/three.core.js","vendor/three.module.min.js"];

// The example film is large. It comes last, and if it does not get through, everything else works all the same.
const name = "app-" + version, big = files.filter((file) => file.endsWith(".mp4")), anew = (file) => new Request(file, { cache: "no-cache" });
self.addEventListener("install", (event) => event.waitUntil((async () => {
  const cache = await caches.open(name);
  await cache.addAll(files.filter((file) => !big.includes(file)).map(anew));
  await self.skipWaiting();
})()));
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== name) await caches.delete(key);
  await self.clients.claim();
  await (await caches.open(name)).addAll(big.map(anew)).catch(() => 0);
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
