/* Cachea la app entera en la primera visita. A partir de ahí funciona sin conexión.
   Al publicar cambios, sube VERSION: fuerza a los dispositivos a bajar lo nuevo. */
const VERSION = "ingles-v2";
const FILES = ["./", "./index.html", "./app.css", "./themes.css", "./app.js", "./store.js",
  "./exercises.js", "./audio.js", "./content/course.js", "./manifest.webmanifest",
  "./icons/icon-180.png", "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache primero: instantáneo y funciona en avión. La red solo si falta algo.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)
    .then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    })
    .catch(() => caches.match("./index.html"))));
});
