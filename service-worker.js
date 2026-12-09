const CACHE = "msc-v5";
const CORE = [
  "./","./index.html","./offline.html","./manifest.json","./css/style.css","./js/app.js",
  "./data/subjects.json","./data/characters.json","./data/english/chapters.json","./data/mathematics/counting-and-addition.json",
  "./assets/icons/icon.svg"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cached = await caches.match(event.request);
    return cached || caches.match("./offline.html");
  }));
});
