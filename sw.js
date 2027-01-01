/* Guarda la agenda en el dispositivo para que abra sin internet.
   Con conexión siempre busca primero la versión más nueva, así una
   corrección llega en cuanto se abre la app, sin tener que cerrarla dos veces. */
const CACHE = "mi-agenda-v5";
const ARCHIVOS = [
  "./", "./index.html", "./app.js", "./questions.js",
  "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
  "./icon-maskable.png", "./apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if(res && res.ok){
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia)).catch(()=>{});
        }
        return res;
      })
      .catch(() => caches.match(req, {ignoreSearch:true})
        .then(hit => hit || caches.match("./index.html")))
  );
});
